'use strict';

// Position controls are passed by the trusted main process, never by an external website.

document.body.className = new URLSearchParams(location.search).get('edge') === 'left' ? 'left' : 'right';
document.querySelector('button').onclick = () => window.returnToLauncher();

const button = document.querySelector('button');
let dismiss;
function render(expanded) {button.classList.toggle('expanded', expanded);document.body.classList.toggle('revealed', expanded);}
function expand(expanded) {clearTimeout(dismiss);render(expanded);void window.expandHomeButton(expanded);}
window.onHomeButtonReveal(render);

// Touching the edge reveals Home; a separate tap on Home returns to the launcher.

const sensor = document.querySelector('#edgeSensor');
sensor.onpointerenter = event => {if(event.pointerType !== 'touch')expand(true);};
sensor.onpointerdown = event => {event.preventDefault();expand(true);dismiss=setTimeout(()=>expand(false),3000);};
button.onpointerenter = () => expand(true);
button.onpointerleave = () => {dismiss=setTimeout(()=>expand(false),900);};
