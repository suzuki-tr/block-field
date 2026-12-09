// Connection data stays in the URL fragment or a directly displayed QR, never a server.
export function encodeSession(payload){
 const bytes=new TextEncoder().encode(JSON.stringify(payload));if(bytes.length>100000)throw Error('接続コードが大きすぎます');
 const compressed=globalThis.pako.deflate(bytes);let raw='';for(let i=0;i<compressed.length;i+=8192)raw+=String.fromCharCode(...compressed.subarray(i,i+8192));return btoa(raw).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
export function decodeSession(token){
 if(typeof token!=='string'||token.length>12000||!/^[A-Za-z0-9_-]+$/.test(token))throw Error('接続コードが正しくありません');
 try{const raw=atob(token.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-token.length%4)%4)),input=Uint8Array.from(raw,c=>c.charCodeAt(0)),parts=[];let size=0;const inflater=new globalThis.pako.Inflate();inflater.onData=part=>{size+=part.length;if(size>100000)throw Error('接続コードが大きすぎます');parts.push(part)};inflater.push(input,true);if(inflater.err)throw Error('invalid');const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length}const p=JSON.parse(new TextDecoder().decode(bytes));if(p.v!==7||!['offer','answer'].includes(p.type)||typeof p.sid!=='string'||!/^[a-f0-9]{32}$/.test(p.sid)||typeof p.pid!=='string'||!/^[a-f0-9]{32}$/.test(p.pid)||typeof p.sdp!=='string'||p.sdp.length>90000)throw Error('invalid');return p}catch{throw Error('接続コードを読み取れません。画面を更新してやり直してね')}
}
export function makeQR(value){const qr=globalThis.qrcode(0,'L');qr.addData(value,'Byte');qr.make();return qr.createSvgTag({cellSize:4,margin:16,scalable:true,title:'接続用QRコード'})}
export function inviteURL(token){const u=new URL(location.href);u.hash='bfjoin='+token;return u.href}
export function extractInvite(value){try{const u=new URL(value,location.href);const token=new URLSearchParams(u.hash.slice(1)).get('bfjoin');if(!token)throw Error();return token}catch{throw Error('招待URLが正しくありません')}}
