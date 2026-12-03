'use strict';

// Cover Windows virtual-switch ordering and certificate changes without touching paired profiles.

const test=require('node:test'),assert=require('node:assert/strict');
const {networkAddresses,certificateWarning}=require('../electron/remote-network.cjs');
const {createCertificate}=require('../electron/remote-tls.cjs');
test('the physical LAN precedes virtual adapters while all local addresses remain available',()=>{
 const ip=address=>({address,family:'IPv4',internal:false});
 assert.deepEqual(networkAddresses({'vEthernet (Default Switch)':[ip('172.21.144.1')],Ethernet:[ip('192.168.1.212'),ip('192.168.1.212')],Loopback:[{...ip('127.0.0.1'),internal:true}],Public:[ip('8.8.8.8')]}),['192.168.1.212','172.21.144.1']);
});
test('certificate diagnostics identify expired and changed addresses without replacing trust',()=>{
 const {cert}=createCertificate(['localhost','192.168.1.212']);
 assert.equal(certificateWarning(cert,['192.168.1.212']),'');assert.match(certificateWarning(cert,['192.168.1.213']),/network address has changed/);
 assert.match(certificateWarning(cert,[],Date.now()+366*86400000),/expired/);assert.match(certificateWarning('invalid',[]),/cannot be read/);
});
