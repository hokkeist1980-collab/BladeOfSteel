export function startApp() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1a6fb0';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 48px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('BLADES OF STEEL REMAKE', canvas.width/2, canvas.height/2 - 20);
  ctx.font = '24px Arial';
  ctx.fillText('Scaffold OK - loading...', canvas.width/2, canvas.height/2 + 30);
}
