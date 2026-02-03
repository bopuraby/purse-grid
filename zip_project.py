import zipfile
import os

def zip_project(output_filename='razer_calendar_deploy.zip'):
    # Files/Dirs to exclude
    EXCLUDES = {
        'venv', '__pycache__', '.git', '.vscode', '.idea', 
        '__pycache__', 'weather_diary.db', # Don't deploy local DB, let server create new or upload separately
        'razer_calendar_deploy.zip', 'start_server.bat', 'start_tunnel.bat',
        'gen_qr.py', 'shorten_and_qr.py', 'reset_db.py', 'cleanup_db.py'
    }
    
    # Files to include explicitly (if seemingly excluded by mistake) or just walk
    # easier to walk and check exclude
    
    with zipfile.ZipFile(output_filename, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for root, dirs, files in os.walk('.'):
            # Edit dirs in-place to skip excluded directories
            dirs[:] = [d for d in dirs if d not in EXCLUDES]
            
            for file in files:
                if file in EXCLUDES:
                    continue
                if file.endswith('.pyc') or file.endswith('.webp') or file.endswith('.png'):
                    # Maybe skip screenshots? keep them for now if assets
                    # Skip system_generated images
                    pass
                
                # Check for system generated folder in path
                if '.system_generated' in root or '.gemini' in root:
                    # Actually we are IN .gemini folder usually? 
                    # User path: c:\Users\ssson\.gemini\antigravity\scratch\fancy-weather
                    # So current dir is the project root.
                    pass
                    
                file_path = os.path.join(root, file)
                arcname = os.path.relpath(file_path, start='.')
                
                # Double check against system folders if any
                if '.system_generated' in file_path:
                    continue

                print(f"Adding {arcname}")
                zipf.write(file_path, arcname)

    print(f"✅ Created {output_filename}")

if __name__ == "__main__":
    zip_project()
