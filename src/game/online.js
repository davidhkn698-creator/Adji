import Peer from 'peerjs';

/**
 * Lightweight P2P Online Multiplayer via PeerJS (WebRTC)
 * Host creates a short code (e.g. ADJI-4821) and plays as Player 0 (Sud).
 * Guest enters the code and plays as Player 1 (Nord).
 */
export class OnlineRoom {
  constructor(callbacks = {}) {
    this.callbacks = callbacks; // { onReady, onConnected, onMove, onRematch, onDisconnect, onError, onStatus }
    this.peer = null;
    this.conn = null;
    this.role = null; // 'host' | 'guest'
    this.roomCode = '';
  }

  generateCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint8Array(8);
    if (globalThis.crypto?.getRandomValues) {
      globalThis.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(bytes, (byte) => chars[byte & 31]).join('');
  }

  peerIdForCode(code) {
    return `adji-benin-3d-${code.toUpperCase().replace(/[^A-Z0-9]/g, '')}`;
  }

  createRoom() {
    this.close();
    this.role = 'host';
    this.roomCode = this.generateCode();
    const id = this.peerIdForCode(this.roomCode);

    this.callbacks.onStatus?.('Création du salon…');
    this.peer = new Peer(id);

    this.peer.on('open', () => {
      this.callbacks.onReady?.(this.roomCode);
      this.callbacks.onStatus?.(`Code : ${this.roomCode} — En attente de l’adversaire…`);
    });

    this.peer.on('connection', (conn) => {
      if (this.conn) {
        conn.close();
        return;
      }
      this.attachConnection(conn);
    });

    this.peer.on('error', (err) => {
      if (err.type === 'unavailable-id') {
        this.createRoom();
        return;
      }
      this.callbacks.onError?.('Connexion impossible. Vérifiez votre réseau.');
    });
  }

  joinRoom(code) {
    const clean = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length !== 8) {
      this.callbacks.onError?.('Entrez le code de salon complet (8 caractères).');
      return;
    }

    this.close();
    this.role = 'guest';
    this.roomCode = clean;
    this.callbacks.onStatus?.(`Connexion au salon ${clean}…`);

    this.peer = new Peer();
    this.peer.on('open', () => {
      const conn = this.peer.connect(this.peerIdForCode(clean), { reliable: true });
      this.attachConnection(conn);
    });

    this.peer.on('error', () => {
      this.callbacks.onError?.('Salon introuvable ou hors ligne.');
    });
  }

  attachConnection(conn) {
    this.conn = conn;
    conn.on('open', () => {
      this.callbacks.onConnected?.(this.role, this.roomCode);
    });

    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'move') {
        if (Number.isInteger(msg.pitIndex) && msg.pitIndex >= 0 && msg.pitIndex < 12) {
          this.callbacks.onMove?.(msg.pitIndex);
        }
      } else if (msg.type === 'rematch') {
        this.callbacks.onRematch?.();
      } else if (msg.type === 'start') {
        this.callbacks.onStart?.();
      } else if (msg.type === 'theme') {
        this.callbacks.onTheme?.(msg.mapId, msg.boardId);
      }
    });

    conn.on('close', () => {
      this.callbacks.onDisconnect?.();
    });

    conn.on('error', () => {
      this.callbacks.onError?.('Erreur de connexion avec l’adversaire.');
    });
  }

  sendMove(pitIndex) {
    if (this.conn && this.conn.open) {
      this.conn.send({ type: 'move', pitIndex });
    }
  }

  sendTheme(mapId, boardId) {
    if (this.conn && this.conn.open) {
      this.conn.send({ type: 'theme', mapId, boardId });
    }
  }

  sendRematch() {
    if (this.conn && this.conn.open) {
      this.conn.send({ type: 'rematch' });
    }
  }

  sendStart() {
    if (this.conn && this.conn.open) {
      this.conn.send({ type: 'start' });
    }
  }

  close() {
    try {
      this.conn?.close();
    } catch {}
    try {
      this.peer?.destroy();
    } catch {}
    this.conn = null;
    this.peer = null;
    this.role = null;
  }
}
