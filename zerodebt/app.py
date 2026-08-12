from flask import Flask, render_template, request, jsonify
import json
import os
from datetime import datetime

app = Flask(__name__)
DATA_FILE = 'data/transactions.json'

def load_transactions():
    if not os.path.exists(DATA_FILE):
        os.makedirs('data', exist_ok=True)
        return []
    with open(DATA_FILE, 'r') as f:
        return json.load(f)

def save_transactions(transactions):
    os.makedirs('data', exist_ok=True)
    with open(DATA_FILE, 'w') as f:
        json.dump(transactions, f, indent=2)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/transactions', methods=['GET'])
def get_transactions():
    return jsonify(load_transactions())

@app.route('/api/transactions', methods=['POST'])
def add_transaction():
    data = request.get_json()
    transactions = load_transactions()
    transaction = {
        'id': str(int(datetime.now().timestamp() * 1000)),
        'type': data['type'],
        'description': data['description'],
        'amount': float(data['amount']),
        'date': data['date'],
        'category': data['category'],
        'note': data.get('note', ''),
        'timestamp': datetime.now().isoformat()
    }
    transactions.insert(0, transaction)
    save_transactions(transactions)
    return jsonify({'success': True, 'transaction': transaction})

@app.route('/api/transactions/<transaction_id>', methods=['DELETE'])
def delete_transaction(transaction_id):
    transactions = load_transactions()
    transactions = [t for t in transactions if t['id'] != transaction_id]
    save_transactions(transactions)
    return jsonify({'success': True})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
