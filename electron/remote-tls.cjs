'use strict';

// Create a local certificate without installing a system trust root or adding dependencies.
// Each remote device must explicitly trust this certificate once for HTTPS/PWA installation.

const crypto = require('node:crypto');
const der = (tag, ...parts) => {const b=Buffer.concat(parts.map(x=>Buffer.from(x)));let n=b.length,bytes=[];do{bytes.unshift(n&255);n>>>=8;}while(n);return Buffer.concat([Buffer.from([tag,...(b.length<128?[b.length]:[128|bytes.length,...bytes])]),b]);};
const seq = (...p) => der(0x30,...p), oid = hex => der(6,Buffer.from(hex,'hex'));
const algorithm = () => seq(oid('2a864886f70d01010b'),der(5,[]));
const pem = (name,b) => `-----BEGIN ${name}-----\n${b.toString('base64').match(/.{1,64}/g).join('\n')}\n-----END ${name}-----\n`;
function createCertificate(hosts) {
 const {privateKey,publicKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
 const name=seq(der(0x31,seq(oid('550403'),der(12,Buffer.from('Real Media Launcher Remote')))));
 const date=value=>der(0x17,Buffer.from(value.toISOString().slice(2,19).replace(/[-:T]/g,'')+'Z'));
 const now=Date.now(),until=new Date(now+365*86400000);
 const sans=hosts.map(host=>/^\d+\.\d+\.\d+\.\d+$/.test(host)?der(0x87,host.split('.').map(Number)):der(0x82,Buffer.from(host)));
 const extensions=der(0xa3,seq(
  seq(oid('551d13'),der(1,[255]),der(4,seq(der(1,[255])))),
  seq(oid('551d11'),der(4,seq(...sans)))
 ));
 // DER requires a positive serial with no redundant leading zero byte.
 // Keep the random serial nonzero and minimally encoded without changing existing saved certificates.

 const serial=crypto.randomBytes(16);serial[0]=(serial[0]&127)||1;
 const tbs=seq(der(0xa0,der(2,[2])),der(2,serial),algorithm(),name,seq(date(new Date(now-86400000)),date(until)),name,publicKey.export({type:'spki',format:'der'}),extensions);
 const certificate=seq(tbs,algorithm(),der(3,[0],crypto.sign('sha256',tbs,privateKey)));
 return {key:privateKey.export({type:'pkcs8',format:'pem'}),cert:pem('CERTIFICATE',certificate),expires:until.toISOString()};
}
module.exports={createCertificate};
