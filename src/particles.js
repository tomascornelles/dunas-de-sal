const COLORS = ['#F5E6C8', '#E8C38A', '#C99A5B', '#9C6B3F'];
const MAX = 140;

export function createParticles() {
  return [];
}

export function updateParticles(particles, vehicle, dt, offRoad = false) {
  const speed = Math.abs(vehicle.speed);
  const rate = Math.min(0.95, (speed / 55) * (offRoad ? 1.6 : 1));

  if (speed > 6 && particles.length < MAX) {
    const puffs = speed > 60 ? 2 : 1;
    for (let i = 0; i < puffs && particles.length < MAX; i += 1) {
      if (Math.random() > rate) continue;
      const spread = 6 + Math.random() * 8;
      const outward = (Math.random() - 0.5) * 30;
      particles.push({
        x: vehicle.x - Math.sin(vehicle.angle) * 11 + (Math.random() - 0.5) * spread,
        y: vehicle.y + Math.cos(vehicle.angle) * 11 + (Math.random() - 0.5) * spread,
        vx: -Math.sin(vehicle.angle) * speed * 0.25 + Math.cos(vehicle.angle) * outward,
        vy: Math.cos(vehicle.angle) * speed * 0.25 + Math.sin(vehicle.angle) * outward,
        life: 0.5 + Math.random() * 0.5,
        maxLife: 1,
        size: 2 + Math.floor(Math.random() * 3),
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
      });
    }
  }

  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const particle = particles[i];
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 1 - dt * 1.5;
    particle.vy *= 1 - dt * 1.5;
    particle.size += dt * 2;
    if (particle.life <= 0) particles.splice(i, 1);
  }
}

export function drawParticles(ctx, particles, camera) {
  for (const particle of particles) {
    const alpha = Math.max(0, Math.min(0.75, particle.life * 0.75));
    const x = Math.round(particle.x - camera.x);
    const y = Math.round(particle.y - camera.y);
    const size = Math.max(1, Math.round(particle.size));

    ctx.globalAlpha = alpha * 0.45;
    ctx.fillStyle = particle.color;
    ctx.fillRect(x - size, y - size, size * 2, size * 2);

    ctx.globalAlpha = alpha;
    ctx.fillRect(x - Math.floor(size / 2), y - Math.floor(size / 2), size, size);
  }
  ctx.globalAlpha = 1;
}
