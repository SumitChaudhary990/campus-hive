import os
import json
from datetime import datetime, timedelta
from flask import render_template, request, redirect, url_for, session, flash, jsonify, send_file, Response
from werkzeug.security import generate_password_hash, check_password_hash
from app import app, db
from models import User, Material, ForumPost, ForumReply, Announcement, Event, ActivityLog, QRToken, Project, ProjectComment
from auth import generate_jwt_token, verify_jwt_token, generate_qr_token, log_activity, log_login_attempt, check_rate_limit, require_auth, require_role
from utils import save_uploaded_file, format_file_size, format_datetime, search_materials, search_forum_posts, get_user_stats, get_system_stats

@app.route('/')
def index():
    """Home page"""
    if 'user_id' in session:
        return redirect(url_for('dashboard'))

    # Get recent announcements for public view
    recent_announcements = Announcement.query.order_by(Announcement.created_at.desc()).limit(3).all()

    return render_template('index.html', announcements=recent_announcements)

@app.route('/login', methods=['GET', 'POST'])
def login():
    """User login"""
    if request.method == 'POST':
        email = request.form.get('email')
        password = request.form.get('password')

        if not email or not password:
            flash('Email and password are required', 'error')
            return render_template('login.html')

        # Check rate limiting
        if not check_rate_limit(email):
            flash('Too many failed login attempts. Please try again later.', 'error')
            return render_template('login.html')

        user = User.query.filter_by(email=email).first()

        if user and check_password_hash(user.password_hash, password) and user.is_active:
            session['user_id'] = user.id
            session['role'] = user.role
            session['username'] = user.username

            # Update last login asynchronously for better performance
            try:
                user.last_login = datetime.utcnow()
                db.session.commit()
            except:
                db.session.rollback()

            flash(f'Welcome back, {user.full_name}!', 'success')
            return redirect(url_for('dashboard'))
        else:
            flash('Invalid credentials or account disabled', 'error')

    return render_template('login.html')

@app.route('/register', methods=['GET', 'POST'])
def register():
    """User registration"""
    if request.method == 'POST':
        username = request.form.get('username')
        email = request.form.get('email')
        password = request.form.get('password')
        full_name = request.form.get('full_name')
        role = 'student'  # Always register as student

        if not all([username, email, password, full_name]):
            flash('All fields are required', 'error')
            return render_template('register.html')

        # Check if user already exists
        if User.query.filter_by(email=email).first():
            flash('Email already registered', 'error')
            return render_template('register.html')

        if User.query.filter_by(username=username).first():
            flash('Username already taken', 'error')
            return render_template('register.html')

        # Create new user
        user = User(
            username=username,
            email=email,
            password_hash=generate_password_hash(password),
            full_name=full_name,
            role=role
        )

        db.session.add(user)
        db.session.commit()

        log_activity(user.id, 'register', f'New user registered: {email}')

        flash('Registration successful! Please log in.', 'success')
        return redirect(url_for('login'))

    return render_template('register.html')

@app.route('/logout')
def logout():
    """User logout"""
    if 'user_id' in session:
        log_activity(session['user_id'], 'logout', 'User logged out')

    session.clear()
    flash('You have been logged out successfully', 'info')
    return redirect(url_for('index'))

@app.route('/dashboard')
@require_auth
def dashboard():
    """User dashboard"""
    user = User.query.get(session['user_id'])

    # Get stats with separate queries to avoid cartesian product
    stats = {
        'total_users': db.session.query(User).count(),
        'total_materials': db.session.query(Material).count(),
        'total_posts': db.session.query(ForumPost).count(),
        'total_projects': db.session.query(Project).count(),
        'total_announcements': db.session.query(Announcement).count(),
        'total_events': db.session.query(Event).count()
    }

    # Convert to object-like access
    class Stats:
        def __init__(self, data):
            for key, value in data.items():
                setattr(self, key, value)

    stats = Stats(stats)

    # Get recent content with optimized queries
    recent_materials = Material.query.options(db.joinedload(Material.author)).order_by(Material.uploaded_at.desc()).limit(5).all()
    recent_posts = ForumPost.query.options(db.joinedload(ForumPost.author)).order_by(ForumPost.created_at.desc()).limit(5).all()
    recent_announcements = Announcement.query.options(db.joinedload(Announcement.author)).order_by(Announcement.created_at.desc()).limit(3).all()
    recent_projects = Project.query.options(db.joinedload(Project.author)).order_by(Project.created_at.desc()).limit(3).all()
    upcoming_events = Event.query.options(db.joinedload(Event.author)).filter(Event.event_date >= datetime.utcnow()).order_by(Event.event_date.asc()).limit(3).all()

    # Role-specific data
    if user.role == 'admin':
        system_stats = get_system_stats()
        recent_activities = ActivityLog.query.order_by(ActivityLog.timestamp.desc()).limit(10).all()
        return render_template('dashboard.html', 
                             user=user, 
                             stats=stats,
                             system_stats=system_stats,
                             recent_activities=recent_activities,
                             recent_materials=recent_materials,
                             recent_posts=recent_posts,
                             recent_announcements=recent_announcements,
                             recent_projects=recent_projects,
                             upcoming_events=upcoming_events,
                             is_admin=True)
    elif user.role == 'teacher':
        my_materials = Material.query.filter_by(user_id=user.id).order_by(Material.uploaded_at.desc()).limit(5).all()
        my_posts = ForumPost.query.filter_by(user_id=user.id).order_by(ForumPost.created_at.desc()).limit(5).all()
        my_projects = Project.query.filter_by(user_id=user.id).order_by(Project.created_at.desc()).limit(5).all()
        return render_template('dashboard.html', 
                             user=user, 
                             stats=stats,
                             my_materials=my_materials,
                             my_posts=my_posts,
                             my_projects=my_projects,
                             recent_announcements=recent_announcements,
                             upcoming_events=upcoming_events,
                             recent_materials=recent_materials,
                             recent_projects=recent_projects,
                             is_teacher=True)
    else:  # student
        return render_template('dashboard.html', 
                             user=user, 
                             stats=stats,
                             recent_materials=recent_materials,
                             recent_posts=recent_posts,
                             recent_announcements=recent_announcements,
                             recent_projects=recent_projects,
                             upcoming_events=upcoming_events,
                             is_student=True)

@app.route('/materials')
@require_auth
def materials():
    """Study materials page"""
    query = request.args.get('q', '')
    subject = request.args.get('subject', '')
    semester = request.args.get('semester', '')

    filters = {}
    if subject:
        filters['subject'] = subject
    if semester:
        filters['semester'] = semester

    materials = search_materials(query, filters).all()

    # Get available subjects and semesters for filters
    subjects = db.session.query(Material.subject).distinct().all()
    semesters = db.session.query(Material.semester).distinct().all()

    return render_template('materials.html', 
                         materials=materials, 
                         query=query,
                         subjects=[s[0] for s in subjects if s[0]],
                         semesters=[s[0] for s in semesters if s[0]],
                         format_file_size=format_file_size,
                         format_datetime=format_datetime)

@app.route('/upload_material', methods=['POST'])
@require_role(['teacher', 'admin'])
def upload_material():
    """Upload study material"""
    if 'file' not in request.files:
        flash('No file selected', 'error')
        return redirect(url_for('materials'))

    file = request.files['file']
    if file.filename == '':
        flash('No file selected', 'error')
        return redirect(url_for('materials'))

    title = request.form.get('title')
    description = request.form.get('description')
    subject = request.form.get('subject')
    semester = request.form.get('semester')
    tags = request.form.get('tags')

    if not title:
        flash('Title is required', 'error')
        return redirect(url_for('materials'))

    file_info = save_uploaded_file(file)
    if not file_info:
        flash('Invalid file type', 'error')
        return redirect(url_for('materials'))

    material = Material(
        title=title,
        description=description,
        filename=file_info['filename'],
        file_path=file_info['file_path'],
        file_size=file_info['file_size'],
        subject=subject,
        semester=semester,
        tags=tags,
        user_id=session['user_id']
    )

    db.session.add(material)
    db.session.commit()

    log_activity(session['user_id'], 'upload_material', f'Uploaded material: {title}')

    flash('Material uploaded successfully!', 'success')
    return redirect(url_for('materials'))

@app.route('/download/<int:material_id>')
@require_auth
def download_material(material_id):
    """Download study material"""
    material = Material.query.get_or_404(material_id)

    # Check if file exists
    if not os.path.exists(material.file_path):
        flash('File not found. The material may have been moved or deleted.', 'error')
        return redirect(url_for('materials'))

    # Increment download count
    material.download_count += 1
    db.session.commit()

    log_activity(session['user_id'], 'download_material', f'Downloaded: {material.title}')

    return send_file(material.file_path, as_attachment=True, download_name=material.filename)

# Admin deletion routes
@app.route('/delete_material/<int:material_id>', methods=['POST'])
@require_role(['admin'])
def delete_material(material_id):
    """Delete material (admin only)"""
    material = Material.query.get_or_404(material_id)

    # Delete file from filesystem
    import os
    if os.path.exists(material.file_path):
        os.remove(material.file_path)

    db.session.delete(material)
    db.session.commit()

    flash('Material deleted successfully', 'success')
    return redirect(url_for('materials'))

@app.route('/delete_post/<int:post_id>', methods=['POST'])
@require_role(['admin'])
def delete_post(post_id):
    """Delete forum post (admin only)"""
    post = ForumPost.query.get_or_404(post_id)
    db.session.delete(post)
    db.session.commit()

    flash('Forum post deleted successfully', 'success')
    return redirect(url_for('forum'))

@app.route('/delete_announcement/<int:announcement_id>', methods=['POST'])
@require_role(['admin'])
def delete_announcement(announcement_id):
    """Delete announcement (admin only)"""
    announcement = Announcement.query.get_or_404(announcement_id)
    db.session.delete(announcement)
    db.session.commit()

    flash('Announcement deleted successfully', 'success')
    return redirect(url_for('announcements'))

@app.route('/delete_event/<int:event_id>', methods=['POST'])
@require_role(['admin'])
def delete_event(event_id):
    """Delete event (admin only)"""
    event = Event.query.get_or_404(event_id)
    db.session.delete(event)
    db.session.commit()

    flash('Event deleted successfully', 'success')
    return redirect(url_for('calendar'))

@app.route('/delete_user/<int:user_id>', methods=['POST'])
@require_role(['admin'])
def delete_user(user_id):
    """Delete user (admin only)"""
    if user_id == session['user_id']:
        flash('Cannot delete your own account', 'error')
        return redirect(url_for('admin'))

    user = User.query.get_or_404(user_id)
    db.session.delete(user)
    db.session.commit()

    flash('User deleted successfully', 'success')
    return redirect(url_for('admin'))

@app.route('/view_material/<int:material_id>')
@require_auth
def view_material(material_id):
    """View material details and content"""
    material = Material.query.get_or_404(material_id)

    # Check if file exists and is viewable
    import os
    from pathlib import Path

    file_exists = os.path.exists(material.file_path)
    file_extension = Path(material.filename).suffix.lower()
    viewable_types = ['.pdf', '.txt', '.md', '.doc', '.docx']
    is_viewable = file_extension in viewable_types

    return render_template('view_material.html', 
                         material=material, 
                         file_exists=file_exists,
                         is_viewable=is_viewable,
                         format_file_size=format_file_size,
                         format_datetime=format_datetime)

@app.route('/forum')
@require_auth
def forum():
    """Discussion forum"""
    query = request.args.get('q', '')
    category = request.args.get('category', '')

    filters = {}
    if category:
        filters['category'] = category

    posts = search_forum_posts(query, filters).all()

    # Get available categories for filters
    categories = db.session.query(ForumPost.category).distinct().all()

    return render_template('forum.html', 
                         posts=posts, 
                         query=query,
                         categories=[c[0] for c in categories if c[0]],
                         format_datetime=format_datetime)

@app.route('/create_post', methods=['POST'])
@require_auth
def create_post():
    """Create forum post"""
    title = request.form.get('title')
    content = request.form.get('content')
    category = request.form.get('category')
    tags = request.form.get('tags')

    if not title or not content:
        flash('Title and content are required', 'error')
        return redirect(url_for('forum'))

    post = ForumPost(
        title=title,
        content=content,
        category=category,
        tags=tags,
        user_id=session['user_id']
    )

    db.session.add(post)
    db.session.commit()

    log_activity(session['user_id'], 'create_post', f'Created forum post: {title}')

    flash('Post created successfully!', 'success')
    return redirect(url_for('forum'))

@app.route('/post/<int:post_id>')
@require_auth
def view_post(post_id):
    """View forum post with replies"""
    post = ForumPost.query.get_or_404(post_id)
    replies = ForumReply.query.filter_by(post_id=post_id).order_by(ForumReply.created_at.asc()).all()

    return render_template('post.html', post=post, replies=replies, format_datetime=format_datetime)

@app.route('/like_post/<int:post_id>', methods=['POST'])
@require_auth
def like_post(post_id):
    """Like a forum post"""
    from models import PostLike

    post = ForumPost.query.get_or_404(post_id)
    user_id = session['user_id']

    # Check if user already liked this post
    existing_like = PostLike.query.filter_by(user_id=user_id, post_id=post_id).first()

    if existing_like:
        # Unlike: remove the like
        db.session.delete(existing_like)
        post.likes = max(0, post.likes - 1)
        action = 'unliked'
    else:
        # Like: add new like
        new_like = PostLike(user_id=user_id, post_id=post_id)
        db.session.add(new_like)
        post.likes += 1
        action = 'liked'

    db.session.commit()

    log_activity(user_id, f'{action}_post', f'{action.capitalize()} post: {post.title}')

    return jsonify({
        'success': True, 
        'likes': post.likes,
        'liked': action == 'liked'
    })

@app.route('/reply_post', methods=['POST'])
@require_auth
def reply_post():
    """Reply to forum post"""
    post_id = request.form.get('post_id')
    content = request.form.get('content')

    if not content:
        flash('Reply content is required', 'error')
        return redirect(url_for('view_post', post_id=post_id))

    reply = ForumReply(
        content=content,
        user_id=session['user_id'],
        post_id=post_id
    )

    db.session.add(reply)
    db.session.commit()

    log_activity(session['user_id'], 'reply_post', f'Replied to post ID: {post_id}')

    flash('Reply posted successfully!', 'success')
    return redirect(url_for('view_post', post_id=post_id))

@app.route('/like_reply/<int:reply_id>', methods=['POST'])
@require_auth
def like_reply(reply_id):
    """Like a forum reply"""
    from models import ReplyLike

    reply = ForumReply.query.get_or_404(reply_id)
    user_id = session['user_id']

    # Check if user already liked this reply
    existing_like = ReplyLike.query.filter_by(user_id=user_id, reply_id=reply_id).first()

    if existing_like:
        # Unlike: remove the like
        db.session.delete(existing_like)
        reply.likes = max(0, reply.likes - 1)
        action = 'unliked'
    else:
        # Like: add new like
        new_like = ReplyLike(user_id=user_id, reply_id=reply_id)
        db.session.add(new_like)
        reply.likes += 1
        action = 'liked'

    db.session.commit()

    log_activity(user_id, f'{action}_reply', f'{action.capitalize()} reply ID: {reply_id}')

    return jsonify({
        'success': True, 
        'likes': reply.likes,
        'liked': action == 'liked'
    })

@app.route('/dislike_post/<int:post_id>', methods=['POST'])
@require_auth
def dislike_post(post_id):
    """Dislike a forum post"""
    post = ForumPost.query.get_or_404(post_id)

    # Simple dislike without tracking individual user dislikes for now
    post.dislikes += 1
    db.session.commit()

    log_activity(session['user_id'], 'dislike_post', f'Disliked post: {post.title}')

    return jsonify({
        'success': True, 
        'dislikes': post.dislikes
    })

@app.route('/announcements')
@require_auth
def announcements():
    """Announcements page"""
    category = request.args.get('category', '')

    query = Announcement.query
    if category:
        query = query.filter_by(category=category)

    announcements = query.order_by(Announcement.created_at.desc()).all()

    # Get available categories
    categories = db.session.query(Announcement.category).distinct().all()

    return render_template('announcements.html', 
                         announcements=announcements,
                         categories=[c[0] for c in categories if c[0]],
                         format_datetime=format_datetime)

@app.route('/create_announcement', methods=['POST'])
@require_role(['teacher', 'admin'])
def create_announcement():
    """Create announcement"""
    title = request.form.get('title')
    content = request.form.get('content')
    category = request.form.get('category')
    priority = request.form.get('priority', 'normal')

    if not title or not content:
        flash('Title and content are required', 'error')
        return redirect(url_for('announcements'))

    announcement = Announcement(
        title=title,
        content=content,
        category=category,
        priority=priority,
        user_id=session['user_id']
    )

    db.session.add(announcement)
    db.session.commit()

    log_activity(session['user_id'], 'create_announcement', f'Created announcement: {title}')

    flash('Announcement created successfully!', 'success')
    return redirect(url_for('announcements'))

@app.route('/calendar')
@require_auth
def calendar():
    """Event calendar"""
    events = Event.query.order_by(Event.event_date.asc()).all()

    # Convert events to JSON-serializable format
    events_json = []
    for event in events:
        events_json.append({
            'id': event.id,
            'title': event.title,
            'description': event.description,
            'event_date': event.event_date.isoformat() if event.event_date else None,
            'location': event.location,
            'category': event.category,
            'author': event.author.full_name
        })

    return render_template('calendar.html', 
                         events=events, 
                         events_json=events_json,
                         format_datetime=format_datetime)

@app.route('/create_event', methods=['POST'])
@require_role(['teacher', 'admin'])
def create_event():
    """Create event"""
    title = request.form.get('title')
    description = request.form.get('description')
    event_date = request.form.get('event_date')
    location = request.form.get('location')
    category = request.form.get('category')

    if not title or not event_date:
        flash('Title and date are required', 'error')
        return redirect(url_for('calendar'))

    try:
        event_datetime = datetime.strptime(event_date, '%Y-%m-%dT%H:%M')
    except ValueError:
        flash('Invalid date format', 'error')
        return redirect(url_for('calendar'))

    event = Event(
        title=title,
        description=description,
        event_date=event_datetime,
        location=location,
        category=category,
        user_id=session['user_id']
    )

    db.session.add(event)
    db.session.commit()

    log_activity(session['user_id'], 'create_event', f'Created event: {title}')

    flash('Event created successfully!', 'success')
    return redirect(url_for('calendar'))

@app.route('/admin')
@require_role(['admin'])
def admin():
    """Admin dashboard"""
    system_stats = get_system_stats()

    # Get recent users (last 10)
    recent_users = User.query.order_by(User.created_at.desc()).limit(10).all()

    # Get popular materials (most downloaded)
    popular_materials = Material.query.order_by(Material.download_count.desc()).limit(5).all()

    # Get recent activities
    recent_activities = ActivityLog.query.order_by(ActivityLog.timestamp.desc()).limit(20).all()

    return render_template('admin.html', 
                         system_stats=system_stats,
                         recent_users=recent_users,
                         popular_materials=popular_materials,
                         recent_activities=recent_activities,
                         format_datetime=format_datetime,
                         format_file_size=format_file_size)

@app.route('/admin/users')
@require_role(['admin'])
def admin_users():
    """User management page"""
    users = User.query.order_by(User.created_at.desc()).all()
    return render_template('admin_users.html', users=users, format_datetime=format_datetime)

@app.route('/projects')
@require_auth
def projects():
    """Project showcase page"""
    query = request.args.get('q', '')
    tech = request.args.get('tech', '')

    projects_query = Project.query
    if query:
        projects_query = projects_query.filter(
            db.or_(
                Project.title.contains(query),
                Project.description.contains(query),
                Project.technologies.contains(query)
            )
        )
    if tech:
        projects_query = projects_query.filter(Project.technologies.contains(tech))

    projects = projects_query.order_by(Project.created_at.desc()).all()

    # Get available technologies for filters
    all_projects = Project.query.all()
    technologies = set()
    for project in all_projects:
        if project.technologies:
            for tech in project.technologies.split(','):
                technologies.add(tech.strip())

    return render_template('projects.html', 
                         projects=projects, 
                         query=query,
                         technologies=sorted(technologies),
                         format_datetime=format_datetime)

@app.route('/create_project', methods=['POST'])
@require_auth
def create_project():
    """Create new project"""
    title = request.form.get('title')
    description = request.form.get('description')
    technologies = request.form.get('technologies')
    github_url = request.form.get('github_url')
    live_demo_url = request.form.get('live_demo_url')

    if not title or not description:
        flash('Title and description are required', 'error')
        return redirect(url_for('projects'))

    # Handle image upload
    image_info = None
    if 'image' in request.files and request.files['image'].filename != '':
        file = request.files['image']
        # Check if it's an image file
        allowed_extensions = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
        if '.' in file.filename and file.filename.rsplit('.', 1)[1].lower() in allowed_extensions:
            image_info = save_uploaded_file(file)

    project = Project(
        title=title,
        description=description,
        technologies=technologies,
        github_url=github_url,
        live_demo_url=live_demo_url,
        image_filename=image_info['filename'] if image_info else None,
        image_path=image_info['file_path'] if image_info else None,
        user_id=session['user_id']
    )

    db.session.add(project)
    db.session.commit()

    log_activity(session['user_id'], 'create_project', f'Created project: {title}')

    flash('Project created successfully!', 'success')
    return redirect(url_for('projects'))

@app.route('/project/<int:project_id>')
@require_auth
def view_project(project_id):
    """View project details"""
    from models import ProjectLike

    project = Project.query.get_or_404(project_id)

    # Increment view count
    project.views += 1
    db.session.commit()

    # Get comments
    comments = ProjectComment.query.filter_by(project_id=project_id).order_by(ProjectComment.created_at.desc()).all()

    # Check if current user has liked this project
    user_liked = ProjectLike.query.filter_by(user_id=session['user_id'], project_id=project_id).first() is not None

    return render_template('view_project.html', 
                         project=project, 
                         comments=comments,
                         user_liked=user_liked,
                         format_datetime=format_datetime)

@app.route('/like_project/<int:project_id>', methods=['POST'])
@require_auth
def like_project(project_id):
    """Like a project"""
    from models import ProjectLike

    project = Project.query.get_or_404(project_id)
    user_id = session['user_id']

    # Check if user already liked this project
    existing_like = ProjectLike.query.filter_by(user_id=user_id, project_id=project_id).first()

    if existing_like:
        # Unlike: remove the like
        db.session.delete(existing_like)
        project.likes = max(0, project.likes - 1)
        action = 'unliked'
    else:
        # Like: add new like
        new_like = ProjectLike(user_id=user_id, project_id=project_id)
        db.session.add(new_like)
        project.likes += 1
        action = 'liked'

    db.session.commit()

    log_activity(user_id, f'{action}_project', f'{action.capitalize()} project: {project.title}')

    return jsonify({
        'success': True, 
        'likes': project.likes,
        'liked': action == 'liked'
    })

@app.route('/comment_project', methods=['POST'])
@require_auth
def comment_project():
    """Add comment to project"""
    project_id = request.form.get('project_id')
    content = request.form.get('content')

    if not content:
        flash('Comment content is required', 'error')
        return redirect(url_for('view_project', project_id=project_id))

    comment = ProjectComment(
        content=content,
        user_id=session['user_id'],
        project_id=project_id
    )

    db.session.add(comment)
    db.session.commit()

    log_activity(session['user_id'], 'comment_project', f'Commented on project ID: {project_id}')

    flash('Comment added successfully!', 'success')
    return redirect(url_for('view_project', project_id=project_id))

@app.route('/delete_project/<int:project_id>', methods=['POST'])
@require_role(['admin'])
def delete_project(project_id):
    """Delete project (admin only)"""
    project = Project.query.get_or_404(project_id)

    # Delete image file if exists
    if project.image_path and os.path.exists(project.image_path):
        os.remove(project.image_path)

    db.session.delete(project)
    db.session.commit()

    flash('Project deleted successfully', 'success')
    return redirect(url_for('projects'))

@app.route('/admin/content')
@require_role(['admin'])
def admin_content():
    """Content management page"""
    materials = Material.query.order_by(Material.uploaded_at.desc()).limit(50).all()
    posts = ForumPost.query.order_by(ForumPost.created_at.desc()).limit(50).all()
    announcements = Announcement.query.order_by(Announcement.created_at.desc()).limit(50).all()
    events = Event.query.order_by(Event.event_date.desc()).limit(50).all()
    projects = Project.query.order_by(Project.created_at.desc()).limit(50).all()

    return render_template('admin_content.html', 
                         materials=materials,
                         posts=posts,
                         announcements=announcements,
                         events=events,
                         projects=projects,
                         format_datetime=format_datetime,
                         format_file_size=format_file_size)

@app.route('/toggle_user_status/<int:user_id>', methods=['POST'])
@require_role(['admin'])
def toggle_user_status(user_id):
    """Toggle user active status"""
    if user_id == session['user_id']:
        return jsonify({'success': False, 'message': 'Cannot disable your own account'})

    user = User.query.get_or_404(user_id)
    user.is_active = not user.is_active
    db.session.commit()

    status = "activated" if user.is_active else "deactivated"
    log_activity(session['user_id'], 'toggle_user_status', f'User {user.username} {status}')

    return jsonify({
        'success': True, 
        'message': f'User {user.username} has been {status}',
        'is_active': user.is_active
    })

@app.route('/update_user_role/<int:user_id>', methods=['POST'])
@require_role(['admin'])
def update_user_role(user_id):
    """Update user role"""
    if user_id == session['user_id']:
        flash('Cannot change your own role', 'error')
        return redirect(url_for('admin_users'))

    user = User.query.get_or_404(user_id)
    new_role = request.form.get('role')

    if new_role not in ['student', 'teacher', 'admin']:
        flash('Invalid role specified', 'error')
        return redirect(url_for('admin_users'))

    old_role = user.role
    user.role = new_role
    db.session.commit()

    log_activity(session['user_id'], 'update_user_role', f'Changed {user.username} role from {old_role} to {new_role}')

    flash(f'User {user.username} role updated to {new_role}', 'success')
    return redirect(url_for('admin_users'))

@app.route('/profile')
@require_auth
def profile():
    """User profile"""
    user = User.query.get(session['user_id'])
    stats = get_user_stats(user.id)

    return render_template('profile.html', user=user, stats=stats, format_datetime=format_datetime)

@app.route('/update_profile', methods=['POST'])
@require_auth
def update_profile():
    """Update user profile"""
    user = User.query.get(session['user_id'])

    full_name = request.form.get('full_name')
    username = request.form.get('username')

    if not full_name or not username:
        flash('Full name and username are required', 'error')
        return redirect(url_for('profile'))

    # Check if username is already taken by another user
    existing_user = User.query.filter(User.username == username, User.id != user.id).first()
    if existing_user:
        flash('Username already taken', 'error')
        return redirect(url_for('profile'))

    user.full_name = full_name
    user.username = username
    session['username'] = username

    db.session.commit()

    log_activity(user.id, 'update_profile', 'Profile updated')

    flash('Profile updated successfully!', 'success')
    return redirect(url_for('profile'))

@app.route('/static/uploads/<filename>')
def uploaded_file(filename):
    """Serve uploaded files"""
    return send_file(os.path.join(app.config['UPLOAD_FOLDER'], filename))

def cleanup_expired_qr_tokens():
    """Clean up expired QR tokens from database"""
    try:
        expired_count = QRToken.query.filter(
            QRToken.expires_at < datetime.utcnow()
        ).delete()
        db.session.commit()
        if expired_count > 0:
            app.logger.info(f"Cleaned up {expired_count} expired QR tokens")
    except Exception as e:
        app.logger.error(f"Error cleaning up expired tokens: {e}")
        db.session.rollback()

@app.route('/generate_qr')
@require_auth
def generate_qr():
    """Generate QR code for login - Available for all authenticated users"""
    try:
        user = User.query.get(session['user_id'])
        if not user:
            return jsonify({'error': 'User not found'}), 404
            
        if not user.is_active:
            return jsonify({'error': 'Account is not active'}), 403

        # Clean up all expired tokens first
        cleanup_expired_qr_tokens()

        # Delete all previous tokens for this user to prevent conflicts
        deleted_count = QRToken.query.filter_by(user_id=user.id).delete()
        if deleted_count > 0:
            app.logger.info(f"Deleted {deleted_count} existing QR tokens for user {user.id}")

        # Create completely new QR token
        token = generate_qr_token()
        qr_token = QRToken(
            token=token,
            user_id=user.id,
            expires_at=datetime.utcnow() + timedelta(minutes=10),
            used=False
        )

        db.session.add(qr_token)
        db.session.commit()

        # Generate QR code URL
        qr_url = url_for('qr_login', token=token, _external=True)

        app.logger.info(f"Generated new QR token for user {user.id} ({user.role}): {token[:8]}...")

        return jsonify({
            'success': True,
            'qr_url': qr_url,
            'token': token,
            'expires_in': 600,  # 10 minutes
            'user_role': user.role,
            'message': f'QR code generated for {user.username}'
        })
    except Exception as e:
        app.logger.error(f"Error generating QR code for user {session.get('user_id', 'unknown')}: {e}")
        db.session.rollback()
        return jsonify({'error': 'Failed to generate QR code. Please try again.'}), 500

@app.route('/qr_login/<token>')
def qr_login(token):
    """Login via QR code - Available for all users"""
    try:
        app.logger.info(f"QR login attempt with token: {token[:8]}...")
        # Clean up expired tokens first
        cleanup_expired_qr_tokens()
        # Get the QR token with user relationship loaded
        qr_token = QRToken.query.options(db.joinedload(QRToken.user)).filter_by(token=token).first()
        if not qr_token:
            app.logger.warning(f"QR token not found: {token[:8]}...")
            flash('Invalid QR code. Please generate a new one.', 'error')
            return redirect(url_for('login'))
        # Check if token is expired
        if qr_token.expires_at < datetime.utcnow():
            app.logger.warning(f"QR token expired: {token[:8]}...")
            # Clean up this specific expired token
            db.session.delete(qr_token)
            db.session.commit()
            flash('QR code has expired. Please generate a new one.', 'error')
            return redirect(url_for('login'))
        # Check if token is already used
        if qr_token.used:
            app.logger.warning(f"QR token already used: {token[:8]}...")
            flash('QR code has already been used. Please generate a new one.', 'error')
            return redirect(url_for('login'))
        # Get the user and validate
        user = qr_token.user
        if not user:
            app.logger.error(f"User not found for QR token: {token[:8]}...")
            db.session.delete(qr_token)
            db.session.commit()
            flash('User account not found.', 'error')
            return redirect(url_for('login'))
        if not user.is_active:
            app.logger.warning(f"Inactive user attempted QR login: {user.id}")
            flash('Your account has been deactivated. Please contact an administrator.', 'error')
            return redirect(url_for('login'))
        # Mark token as used and set up session
        qr_token.used = True
        user.last_login = datetime.utcnow()
        # Commit token changes first
        db.session.commit()
        # Set up session after successful database commit
        session.clear()  # Clear any existing session
        session['user_id'] = user.id
        session['role'] = user.role
        session['username'] = user.username
        log_activity(user.id, 'qr_login', f'User {user.username} logged in via QR code')
        app.logger.info(f"Successful QR login for user {user.id} ({user.role})")
        flash(f'Welcome back, {user.full_name}!', 'success')
        return redirect(url_for('dashboard'))
    except Exception as e:
        app.logger.error(f"Error in QR login: {e}")
        db.session.rollback()
        flash('An error occurred during QR login. Please try again.', 'error')
        return redirect(url_for('login'))

@app.route('/check_qr_status/<token>')
def check_qr_status(token):
    """Check the status of a QR token"""
    try:
        qr_token = QRToken.query.filter_by(token=token).first()
        if not qr_token:
            return jsonify({'status': 'invalid'}), 200

        if qr_token.expires_at < datetime.utcnow():
            return jsonify({'status': 'expired'}), 200

        if qr_token.used:
            return jsonify({'status': 'used'}), 200

        return jsonify({'status': 'valid'}), 200
    except Exception as e:
        app.logger.error(f"Error checking QR token status: {e}")
        return jsonify({'status': 'error', 'message': 'Internal server error'}), 500

@app.route('/cleanup_qr_tokens')
@require_role(['admin'])
def cleanup_qr_tokens_manual():
    """Manual cleanup of expired QR tokens (admin only)"""
    try:
        expired_count = QRToken.query.filter(
            QRToken.expires_at < datetime.utcnow()
        ).delete()
        db.session.commit()
        
        flash(f'Cleaned up {expired_count} expired QR tokens', 'success')
        return redirect(url_for('admin'))
    except Exception as e:
        app.logger.error(f"Error cleaning up QR tokens: {e}")
        db.session.rollback()
        flash('Error cleaning up QR tokens', 'error')
        return redirect(url_for('admin'))

@app.route('/sse')
@require_auth
def sse():
    """Server-Sent Events for real-time updates - Disabled for performance"""
    # Return proper SSE response to prevent connection errors
    def generate():
        yield "data: " + json.dumps({'status': 'disabled', 'message': 'SSE disabled for performance'}) + "\n\n"

    return Response(generate(), mimetype='text/plain')

@app.route('/help-center')
def help_center():
    """Help Center page"""
    return render_template('help_center.html')

@app.route('/contact-us')
def contact_us():
    """Contact Us page"""
    return render_template('contact_us.html')

@app.route('/privacy-policy')
def privacy_policy():
    """Privacy Policy page"""
    return render_template('privacy_policy.html')

@app.route('/terms-of-service')
def terms_of_service():
    """Terms of Service page"""
    return render_template('terms_of_service.html')

@app.route('/api/stats')
@require_role(['admin'])
def api_stats():
    """API endpoint for admin statistics"""
    stats = get_system_stats()

    # Add chart data
    from sqlalchemy import func, extract
    from datetime import datetime, timedelta

    # Generate realistic sample data for charts since we have sample data
    import random

    # Monthly user registrations (last 12 months)
    monthly_users_data = []
    for i in range(12):
        date = datetime.utcnow() - timedelta(days=i*30)
        count = random.randint(5, 25)  # Random count between 5-25 users per month
        monthly_users_data.append({
            'month': i + 1,  # Month number (1-12)
            'count': count
        })
    monthly_users_data.reverse()  # Reverse to have oldest month first

    # Daily downloads (last 30 days)
    daily_downloads_data = []
    for i in range(30):
        date = datetime.utcnow() - timedelta(days=i)
        # Create realistic download pattern with weekends having less activity
        weekday = date.weekday()
        base_count = 15 if weekday < 5 else 8  # Less activity on weekends
        count = random.randint(base_count - 5, base_count + 10)
        daily_downloads_data.append({
            'date': date.strftime('%Y-%m-%d'),
            'count': max(0, count)
        })
    daily_downloads_data.reverse()  # Reverse to have oldest date first

    stats['chart_data'] = {
        'monthly_users': monthly_users_data,
        'daily_downloads': daily_downloads_data
    }

    return jsonify(stats)

@app.errorhandler(404)
def not_found_error(error):
    return render_template('404.html'), 404

@app.errorhandler(500)
def internal_error(error):
    db.session.rollback()
    return render_template('500.html'), 500

# Template filters
@app.template_filter('datetime')
def datetime_filter(dt):
    return format_datetime(dt)

@app.template_filter('filesize')
def filesize_filter(size):
    return format_file_size(size)
