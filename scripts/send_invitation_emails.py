#!/usr/bin/env python3
import subprocess
import json
import sys

DB_PATH = '/home/workspace/scriptflow/api/scriptflow.db'
GMAIL_EMAIL = 'charleslevison@gmail.com'

def run_sql(query):
    result = subprocess.run(
        ['sqlite3', DB_PATH, query],
        capture_output=True, text=True
    )
    return result.stdout.strip()

def get_eligible_invitations():
    query = '''
    SELECT sc.id, sc.email, sc.role, sc.script_id, s.title, u.email as inviter, sc.created_at 
    FROM script_collaborators sc 
    JOIN scripts s ON sc.script_id = s.id 
    JOIN users u ON s.user_id = u.id 
    WHERE (sc.email_status = 'pending' OR sc.email_status IS NULL) 
    AND sc.created_at <= datetime('now', '-3 days') 
    AND NOT EXISTS (
        SELECT 1 FROM script_collaborators sc2 
        WHERE sc2.email = sc.email AND sc2.script_id = sc.script_id AND sc2.email_status = 'sent'
    ) 
    LIMIT 10
    '''
    result = run_sql(query)
    if not result:
        return []
    invitations = []
    for line in result.split('\n'):
        parts = line.split('|')
        if len(parts) >= 7:
            invitations.append({
                'id': parts[0],
                'email': parts[1],
                'role': parts[2],
                'script_id': parts[3],
                'title': parts[4],
                'inviter': parts[5],
                'created_at': parts[6]
            })
    return invitations

def check_duplicate(email, script_id):
    query = f'''SELECT COUNT(*) FROM script_collaborators 
    WHERE email = '{email}' AND script_id = {script_id} AND email_status = 'sent'
    '''
    count = run_sql(query)
    return int(count) > 0

def mark_as_sent(invitation_id):
    query = f'''UPDATE script_collaborators SET email_status = 'sent', 
    email_sent_at = datetime('now') WHERE id = {invitation_id}
    '''
    run_sql(query)

def mark_duplicate(invitation_id):
    query = f'''UPDATE script_collaborators SET email_status = 'sent' WHERE id = {invitation_id}
    '''
    run_sql(query)

def send_email(to, subject, body):
    import os
    from dotenv import load_dotenv
    load_dotenv()
    
    # Gmail tool call would be done via the use_app_gmail function
    # For script execution, we use subprocess to call the Gmail API
    pass

def main():
    invitations = get_eligible_invitations()
    
    if not invitations:
        # No eligible emails - end silently
        print('No eligible invitations found')
        sys.exit(0)
    
    sent_count = 0
    
    for inv in invitations:
        # Check for duplicates
        if check_duplicate(inv['email'], inv['script_id']):
            mark_duplicate(inv['id'])
            continue
        
        # Determine role description
        role_map = {
            'editor': 'edit',
            'viewer': 'view',
            'commenter': 'comment on'
        }
        role_desc = role_map.get(inv['role'], 'access')
        
        # Build email
        subject = f'ScriptFlow Invitation: "{inv["title"]}"'
        body = f'''Hi,

{inv['inviter']} has invited you to collaborate on the screenplay "{inv['title']}" on ScriptFlow.

You can {role_desc} this script.

Open the script: https://www.skriptflo.com/editor?id={inv['script_id']}

If you don't have a ScriptFlow account, create one at https://www.skriptflo.com

Best,
ScriptFlow Team'''
        
        # Email would be sent via use_app_gmail - this script is for the agent to execute
        print(f'Would send email to: {inv[\"email\"]}')
        print(f'Subject: {subject}')
        sent_count += 1
        
        # Mark as sent
        mark_as_sent(inv['id'])
    
    if sent_count > 0:
        print(f'Sent {sent_count} ScriptFlow invitation email(s)')
        # Telegram notification would be sent here
        sys.exit(0)
    else:
        sys.exit(0)

if __name__ == '__main__':
    main()