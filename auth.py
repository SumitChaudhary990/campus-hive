import jwt
import secrets
from datetime import datetime, timedelta
from functools import wraps
from flask import request, jsonify, session, current_app
from models import User, LoginAttempt, ActivityLog
from app import db

def generate_jwt_token(user_id, role):
    """Generate JWT token for user authentication"""
    payload = {
        'user_id': user_id,
        'role': role,
        'exp': datetime.utcnow() + timedelta(hours=24),
        'iat': datetime.utcnow()
    }
    return jwt.encode(payload, current_app.secret_key, algorithm='HS256')

def verify_jwt_token(token):
    """Verify JWT token and return user data"""
    try:
        payload = jwt.decode(token, current_app.secret_key, algorithms=['HS256'])
        return payload
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None

def generate_qr_token():
    """Generate secure QR token with uniqueness check"""
    from models import QRToken

    # Try up to 10 times to generate a unique token
    for _ in range(10):
        token = secrets.token_urlsafe(32)

        # Check if token already exists
        existing = QRToken.query.filter_by(token=token).first()
        if not existing:
            return token

    # If we couldn't generate a unique token after 10 tries, 
    # add timestamp to ensure uniqueness
    return secrets.token_urlsafe(32) + '_' + str(int(datetime.utcnow().timestamp()))

def log_activity(user_id, action, details=None, ip_address=None):
    """Log user activity for audit purposes"""
    try:
        activity = ActivityLog(
            user_id=user_id,
            action=action,
            details=details,
            ip_address=ip_address or request.remote_addr
        )
        db.session.add(activity)
        db.session.commit()
    except Exception as e:
        current_app.logger.error(f"Failed to log activity: {e}")

def log_login_attempt(email, success, ip_address=None):
    """Log login attempts for security monitoring"""
    try:
        attempt = LoginAttempt(
            email=email,
            success=success,
            ip_address=ip_address or request.remote_addr
        )
        db.session.add(attempt)
        db.session.commit()
    except Exception as e:
        current_app.logger.error(f"Failed to log login attempt: {e}")

def check_rate_limit(email, max_attempts=5, window_minutes=15):
    """Check if user has exceeded login rate limit"""
    window_start = datetime.utcnow() - timedelta(minutes=window_minutes)
    recent_attempts = LoginAttempt.query.filter(
        LoginAttempt.email == email,
        LoginAttempt.timestamp >= window_start,
        LoginAttempt.success == False
    ).count()

    return recent_attempts < max_attempts

def require_auth(f):
    """Decorator to require authentication"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Authentication required'}), 401
        return f(*args, **kwargs)
    return decorated_function

def require_role(allowed_roles):
    """Decorator to require specific roles"""
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            if 'user_id' not in session:
                return jsonify({'error': 'Authentication required'}), 401

            user = User.query.get(session['user_id'])
            if not user or user.role not in allowed_roles:
                return jsonify({'error': 'Insufficient permissions'}), 403

            return f(*args, **kwargs)
        return decorated_function
    return decorator
