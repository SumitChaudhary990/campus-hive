import os
import uuid
from werkzeug.utils import secure_filename
from flask import current_app
from datetime import datetime
from app import db
from models import User, Material, ForumPost, Announcement, Event, ActivityLog
from sqlalchemy import func

ALLOWED_EXTENSIONS = {
    'pdf', 'doc', 'docx', 'ppt', 'pptx', 'txt', 'jpg', 'jpeg', 'png', 'gif'
}

def allowed_file(filename):
    """Check if file extension is allowed"""
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def save_uploaded_file(file):
    """Save uploaded file and return file info"""
    if file and file.filename:
        # Generate unique filename
        filename = secure_filename(file.filename)
        unique_filename = f"{uuid.uuid4().hex}_{filename}"

        # Create upload directory if it doesn't exist
        upload_dir = current_app.config['UPLOAD_FOLDER']
        os.makedirs(upload_dir, exist_ok=True)

        # Save file
        file_path = os.path.join(upload_dir, unique_filename)
        file.save(file_path)

        # Get file size
        file_size = os.path.getsize(file_path)

        return {
            'filename': unique_filename,
            'file_path': file_path,
            'file_size': file_size
        }

    return None

def format_file_size(size_bytes):
    """Format file size in human readable format"""
    if size_bytes == 0:
        return "0B"
    size_names = ["B", "KB", "MB", "GB"]
    i = 0
    while size_bytes >= 1024 and i < len(size_names) - 1:
        size_bytes /= 1024.0
        i += 1
    return f"{size_bytes:.2f} {size_names[i]}"

def format_datetime(dt):
    """Format datetime for display"""
    if not dt:
        return "N/A"

    now = datetime.utcnow()
    diff = now - dt

    if diff.days > 0:
        return f"{diff.days} days ago"
    elif diff.seconds > 3600:
        hours = diff.seconds // 3600
        return f"{hours} hours ago"
    elif diff.seconds > 60:
        minutes = diff.seconds // 60
        return f"{minutes} minutes ago"
    else:
        return "Just now"

def search_materials(query, filters=None):
    """Search materials with full-text search"""
    from models import Material
    from sqlalchemy import or_, and_

    # Base query
    materials = Material.query

    # Apply text search
    if query:
        search_filter = or_(
            Material.title.ilike(f'%{query}%'),
            Material.description.ilike(f'%{query}%'),
            Material.tags.ilike(f'%{query}%'),
            Material.subject.ilike(f'%{query}%')
        )
        materials = materials.filter(search_filter)

    # Apply additional filters
    if filters:
        if filters.get('subject'):
            materials = materials.filter(Material.subject == filters['subject'])
        if filters.get('semester'):
            materials = materials.filter(Material.semester == filters['semester'])

    return materials.order_by(Material.uploaded_at.desc())

def search_forum_posts(query, filters=None):
    """Search forum posts with full-text search"""
    from models import ForumPost
    from sqlalchemy import or_

    # Base query
    posts = ForumPost.query

    # Apply text search
    if query:
        search_filter = or_(
            ForumPost.title.ilike(f'%{query}%'),
            ForumPost.content.ilike(f'%{query}%'),
            ForumPost.tags.ilike(f'%{query}%')
        )
        posts = posts.filter(search_filter)

    # Apply additional filters
    if filters:
        if filters.get('category'):
            posts = posts.filter(ForumPost.category == filters['category'])

    return posts.order_by(ForumPost.created_at.desc())

def get_user_stats(user_id):
    """Get user activity statistics"""
    from models import Material, ForumPost, ForumReply, ActivityLog

    stats = {
        'materials_uploaded': Material.query.filter_by(user_id=user_id).count(),
        'forum_posts': ForumPost.query.filter_by(user_id=user_id).count(),
        'forum_replies': ForumReply.query.filter_by(user_id=user_id).count(),
        'recent_activities': ActivityLog.query.filter_by(user_id=user_id).order_by(ActivityLog.timestamp.desc()).limit(5).all()
    }

    return stats

def get_system_stats():
    """Get system-wide statistics for admin dashboard"""
    from models import User, Material, ForumPost, ActivityLog
    from sqlalchemy import func

    stats = {
        'total_users': User.query.count(),
        'active_users': User.query.filter_by(is_active=True).count(),
        'total_materials': Material.query.count(),
        'total_downloads': db.session.query(func.sum(Material.download_count)).scalar() or 0,
        'total_forum_posts': ForumPost.query.count(),
        'recent_activities': ActivityLog.query.order_by(ActivityLog.timestamp.desc()).limit(10).all()
    }

    return stats
import os
import time
import hashlib
from pathlib import Path
from datetime import datetime
from werkzeug.utils import secure_filename
from app import db
from functools import wraps

# Simple in-memory cache for frequently accessed data
_cache = {}
_cache_timestamps = {}
CACHE_TIMEOUT = 300  # 5 minutes

def cached(timeout=CACHE_TIMEOUT):
    """Simple caching decorator"""
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            # Create cache key from function name and arguments
            cache_key = f"{func.__name__}:{hash(str(args) + str(sorted(kwargs.items())))}"
            
            # Check if we have cached data that's still valid
            if cache_key in _cache and cache_key in _cache_timestamps:
                if time.time() - _cache_timestamps[cache_key] < timeout:
                    return _cache[cache_key]
            
            # Call function and cache result
            result = func(*args, **kwargs)
            _cache[cache_key] = result
            _cache_timestamps[cache_key] = time.time()
            
            return result
        return wrapper
    return decorator

def clear_cache():
    """Clear all cached data"""
    global _cache, _cache_timestamps
    _cache.clear()
    _cache_timestamps.clear()

def save_uploaded_file(file):
    """Save uploaded file and return file info"""
    if not file or file.filename == '':
        return None
    
    # Check file extension
    allowed_extensions = {
        'txt', 'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx',
        'png', 'jpg', 'jpeg', 'gif', 'webp', 'zip', 'rar', 'py', 'js', 'html', 'css'
    }
    
    if '.' not in file.filename:
        return None
    
    file_extension = file.filename.rsplit('.', 1)[1].lower()
    if file_extension not in allowed_extensions:
        return None
    
    # Generate unique filename
    original_filename = secure_filename(file.filename)
    timestamp = str(int(time.time()))
    unique_id = hashlib.md5(f"{timestamp}{original_filename}".encode()).hexdigest()[:8]
    filename = f"{unique_id}_{original_filename}"
    
    # Save file
    upload_folder = os.path.join(os.getcwd(), 'uploads')
    os.makedirs(upload_folder, exist_ok=True)
    file_path = os.path.join(upload_folder, filename)
    
    file.save(file_path)
    file_size = os.path.getsize(file_path)
    
    return {
        'filename': filename,
        'file_path': file_path,
        'file_size': file_size,
        'original_filename': original_filename
    }

def format_file_size(size_bytes):
    """Format file size in human readable format"""
    if not size_bytes:
        return "0 B"
    
    for unit in ['B', 'KB', 'MB', 'GB']:
        if size_bytes < 1024.0:
            return f"{size_bytes:.1f} {unit}"
        size_bytes /= 1024.0
    return f"{size_bytes:.1f} TB"

def format_datetime(dt):
    """Format datetime for display"""
    if not dt:
        return "Unknown"
    
    now = datetime.utcnow()
    diff = now - dt
    
    if diff.days > 7:
        return dt.strftime('%Y-%m-%d %H:%M')
    elif diff.days > 0:
        return f"{diff.days} day{'s' if diff.days > 1 else ''} ago"
    elif diff.seconds > 3600:
        hours = diff.seconds // 3600
        return f"{hours} hour{'s' if hours > 1 else ''} ago"
    elif diff.seconds > 60:
        minutes = diff.seconds // 60
        return f"{minutes} minute{'s' if minutes > 1 else ''} ago"
    else:
        return "Just now"

@cached(timeout=600)  # Cache for 10 minutes
def search_materials(query='', filters=None):
    """Search materials with caching"""
    from models import Material
    
    materials_query = Material.query
    
    if query:
        materials_query = materials_query.filter(
            db.or_(
                Material.title.ilike(f'%{query}%'),
                Material.description.ilike(f'%{query}%'),
                Material.tags.ilike(f'%{query}%')
            )
        )
    
    if filters:
        if 'subject' in filters and filters['subject']:
            materials_query = materials_query.filter(Material.subject == filters['subject'])
        if 'semester' in filters and filters['semester']:
            materials_query = materials_query.filter(Material.semester == filters['semester'])
    
    return materials_query.order_by(Material.uploaded_at.desc())

@cached(timeout=300)  # Cache for 5 minutes
def search_forum_posts(query='', filters=None):
    """Search forum posts with caching"""
    from models import ForumPost
    
    posts_query = ForumPost.query
    
    if query:
        posts_query = posts_query.filter(
            db.or_(
                ForumPost.title.ilike(f'%{query}%'),
                ForumPost.content.ilike(f'%{query}%'),
                ForumPost.tags.ilike(f'%{query}%')
            )
        )
    
    if filters:
        if 'category' in filters and filters['category']:
            posts_query = posts_query.filter(ForumPost.category == filters['category'])
    
    return posts_query.order_by(ForumPost.created_at.desc())

@cached(timeout=900)  # Cache for 15 minutes
def get_user_stats(user_id):
    """Get user statistics with caching"""
    from models import Material, ForumPost, Project
    
    stats = {
        'materials_uploaded': Material.query.filter_by(user_id=user_id).count(),
        'posts_created': ForumPost.query.filter_by(user_id=user_id).count(),
        'projects_created': Project.query.filter_by(user_id=user_id).count(),
    }
    
    # Get total downloads for user's materials
    user_materials = Material.query.filter_by(user_id=user_id).all()
    stats['total_downloads'] = sum(material.download_count for material in user_materials)
    
    return stats

@cached(timeout=600)  # Cache for 10 minutes
def get_system_stats():
    """Get system statistics with caching"""
    from models import User, Material, ForumPost, Announcement, Event, Project, ActivityLog
    
    stats = {
        'total_users': User.query.count(),
        'active_users': User.query.filter_by(is_active=True).count(),
        'total_materials': Material.query.count(),
        'total_posts': ForumPost.query.count(),
        'total_announcements': Announcement.query.count(),
        'total_events': Event.query.count(),
        'total_projects': Project.query.count(),
        'total_activities': ActivityLog.query.count(),
    }
    
    # Get role distribution
    from sqlalchemy import func
    role_stats = db.session.query(
        User.role,
        func.count(User.id)
    ).group_by(User.role).all()
    
    stats['role_distribution'] = {role: count for role, count in role_stats}
    
    return stats
