const panel=document.getElementById('chat-panel');
const launcher=document.getElementById('chat-launcher');
const messages=document.getElementById('chat-messages');
const input=document.getElementById('chat-input');
function openChat(){panel.classList.add('open');setTimeout(()=>input.focus(),100)}
function closeChat(){panel.classList.remove('open')}
launcher.addEventListener('click',openChat);
document.getElementById('open-chat').addEventListener('click',openChat);
document.getElementById('close-chat').addEventListener('click',closeChat);
function addMessage(text,who){const el=document.createElement('div');el.className='message '+who;el.textContent=text;messages.appendChild(el);messages.scrollTop=messages.scrollHeight}
async function sendMessage(text){if(!text.trim())return;document.querySelector('.quick-prompts')?.remove();addMessage(text,'user');input.value='';const wait=document.createElement('div');wait.className='message bot';wait.textContent='DollGuide réfléchit…';messages.appendChild(wait);messages.scrollTop=messages.scrollHeight;try{const res=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:text})});const data=await res.json();wait.textContent=data.reply}catch(e){wait.textContent="Une erreur est survenue. Réessaie dans un instant."}}
document.getElementById('chat-form').addEventListener('submit',e=>{e.preventDefault();sendMessage(input.value)});
document.querySelectorAll('.quick-prompts button').forEach(b=>b.addEventListener('click',()=>sendMessage(b.textContent)));
const search=document.getElementById('search'),filter=document.getElementById('filter');
function filterProducts(){let q=search.value.toLowerCase(),s=filter.value;let shown=0;document.querySelectorAll('.product-card').forEach(card=>{let ok=card.dataset.name.includes(q)||card.dataset.style.toLowerCase().includes(q);if(s)ok=ok&&card.dataset.style===s;card.style.display=ok?'':'none';if(ok)shown++});document.getElementById('empty').hidden=shown!==0}
search.addEventListener('input',filterProducts);filter.addEventListener('change',filterProducts);
document.querySelectorAll('.style-chips button').forEach(b=>b.addEventListener('click',()=>{filter.value=b.dataset.style;search.value='';filterProducts();document.getElementById('boutique').scrollIntoView({behavior:'smooth'});document.querySelectorAll('.style-chips button').forEach(x=>x.classList.toggle('active',x===b))}));
document.querySelectorAll('.heart').forEach(b=>b.addEventListener('click',()=>{b.classList.toggle('liked');b.textContent=b.classList.contains('liked')?'♥':'♡'}));
document.querySelectorAll('.details').forEach(b=>b.addEventListener('click',()=>{const card=b.closest('.product-card');const title=card.querySelector('h3').textContent;const price=card.querySelector('.product-bottom strong').textContent;const style=card.dataset.style;openChat();sendMessage(`Je voudrais des informations sur ${title}, ${price}, style ${style}.`)}));
