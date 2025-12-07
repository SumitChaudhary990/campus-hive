import os
from app import app  # your Flask app instance

if __name__ == '__main__':
    debug_mode = os.environ.get('DEBUG', 'True').lower() == 'true'

    port = int(os.environ.get('PORT', 5000))

    if debug_mode:
        # Run Flask's built-in dev server
        app.run(host='0.0.0.0', port=port, debug=False, threaded=True)
    else:
        # Run production server via Waitress if available
        try:
            from waitress import serve
            print(" Running with Waitress in production mode...")
            serve(app, host='0.0.0.0', port=port)
        except ImportError:
            print(" Waitress not installed. Install it or run with a proper WSGI server.")
