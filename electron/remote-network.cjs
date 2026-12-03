'use strict';

// Prefer a physical LAN adapter over virtual switches and VPNs, retaining every usable address.

const localAddress=value=>{const ip=String(value).replace(/^::ffff:/,'');return /^(10\.|127\.|192\.168\.|169\.254\.)/.test(ip)||/^172\.(1[6-9]|2\d|3[01])\./.test(ip)||/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip);};
function networkAddresses(interfaces){
 const candidates=Object.entries(interfaces).flatMap(([name,items])=>(items||[]).filter(x=>x.family==='IPv4'&&!x.internal&&localAddress(x.address)).map(x=>({address:x.address,rank:(/vethernet|virtual|vmware|vbox|hyper-v|wsl|docker|vpn|tailscale|wireguard|zerotier|\btun\b|\btap\b/i.test(name)?2:0)+(x.address.startsWith('169.254.')?1:0)})));
 return [...new Set(candidates.sort((a,b)=>a.rank-b.rank).map(x=>x.address))];
}

// Keep the existing trust identity; explain when the user needs to refresh it explicitly.

function certificateWarning(pem,addresses,now=Date.now()){
 if(!pem)return '';
 try{const cert=new (require('node:crypto').X509Certificate)(pem);
  if(now<Date.parse(cert.validFrom)||now>=Date.parse(cert.validTo))return 'The remote certificate is expired or not yet valid. Check the PC clock, then refresh the certificate and trust it again on the phone.';
  if(addresses.some(ip=>!cert.checkIP(ip)))return 'A network address has changed since pairing. If the phone shows a certificate warning, refresh the certificate below and trust it again using the current Setup address.';
 }catch{return 'The remote certificate cannot be read. Refresh it below and trust it again on the phone.';}
 return '';
}
module.exports={localAddress,networkAddresses,certificateWarning};
