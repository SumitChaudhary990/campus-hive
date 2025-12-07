import os
import logging
from flask import Flask, render_template
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy.orm import DeclarativeBase
from werkzeug.middleware.proxy_fix import ProxyFix
from flask_cors import CORS
from werkzeug.security import generate_password_hash

# Configure logging
logging.basicConfig(level=logging.DEBUG)

class Base(DeclarativeBase):
    pass

db = SQLAlchemy(model_class=Base)

# Create Flask app
app = Flask(__name__)
app.secret_key = os.environ.get("SESSION_SECRET", "campus_hive_secret_key_2024")
app.wsgi_app = ProxyFix(app.wsgi_app, x_proto=1, x_host=1)

# Configure SERVER_NAME for correct URL generation in production
# This should be set to your Render domain (e.g., campus-hive-9eaz.onrender.com)
if os.environ.get('SERVER_NAME'):
    app.config['SERVER_NAME'] = os.environ.get('SERVER_NAME')
    app.config['PREFERRED_URL_SCHEME'] = os.environ.get('PREFERRED_URL_SCHEME', 'https')
    logging.info(f"SERVER_NAME set to: {app.config['SERVER_NAME']}")
    logging.info(f"PREFERRED_URL_SCHEME set to: {app.config['PREFERRED_URL_SCHEME']}")
# Configure CORS
CORS(app)

# Corrected DB URL with port 5432
database_url = os.environ.get(
    "DATABASE_URL",
    "postgresql://Campus-Hive_owner:npg_WeZ1lmNiBq5A@ep-lingering-river-a7yvt5oj-pooler.ap-southeast-2.aws.neon.tech:5432/Campus-Hive?sslmode=require"
)
app.config["SQLALCHEMY_DATABASE_URI"] = database_url
app.config["SQLALCHEMY_ENGINE_OPTIONS"] = {
    "pool_recycle": 300,
    "pool_pre_ping": True,
    "pool_size": 10,
    "max_overflow": 20,
    "pool_timeout": 30,
    "echo": False
}
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

# File upload config
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max
app.config['UPLOAD_FOLDER'] = 'uploads'
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# Initialize DB with app
db.init_app(app)

# Routes for your pages
@app.route('/terms-of-service')
def terms():
    return render_template('terms-of-service.html')

@app.route('/privacy-policy')
def privacy():
    return render_template('privacy-policy.html')

# Setup DB, admin user, and import models/routes
with app.app_context():
    import models  # noqa
    import routes  # noqa

    # Create DB tables
    db.create_all()

    from models import User

    # Create default admin if missing
    if not User.query.filter_by(email='admin@campushive.com').first():
        admin_user = User(
            username='admin',
            email='admin@campushive.com',
            password_hash=generate_password_hash('admin123'),
            role='admin',
            full_name='System Administrator'
        )
        db.session.add(admin_user)
        db.session.commit()
        logging.info("✅ Default admin created: admin@campushive.com / admin123")
