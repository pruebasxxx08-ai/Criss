// Estaciones 1 a 3: de dos nombres al guion escrito.
export default ({ caso, igual, cierto, hasta, dormir }) => {
  caso('armar: de dos nombres al guion guardado', {}, async ({ p, sim, ir, armar, listo, guardado, sana, url }) => {
    await ir(); await sana('portada'); await armar(); await listo(); const fight = (await guardado())[0];
    igual(fight.planos.length, 33, 'planos'); igual(fight.luchadores.map((l) => l.nombre), ['Ilse Marén', 'Tobar Quintal'], 'luchadores'); igual(fight.poder.ganador, 'A', 'ganador'); igual(fight.actos.length, 4, 'actos');
    const s = fight.planos.reduce((n, x) => n + x.dur, 0) / 24; cierto(s > 50 && s < 75, `dura ${s} s y se pidieron 60`);
    // Los nombres escritos solo los ve el juez: nunca llegan a la mesa de dibujo.
    const [juez, ...resto] = sim.pedidos.map((x) => x.entrada); cierto(juez.includes('Nira Solano') && juez.includes('Dargo Peñalver'), 'el juez no recibió los nombres'); for (const t of resto) cierto(!/Nira|Dargo|Solano|Peñalver/.test(t), 'un nombre escrito llegó a las órdenes de dibujo');
    igual(sim.pedidos.length, 6, 'peticiones a Claude'); await sana('guion'); cierto((await p.locator('.plano').count()) === 33, 'no se ven todos los planos');
    // Recargar deja todo donde estaba.
    igual(new URL(p.url()).hash, '#pelea', 'dirección'); await p.reload(); await p.waitForSelector('.plano'); igual(await p.locator('.plano').count(), 33, 'planos al recargar'); igual(sim.pedidos.length, 6, 'peticiones después de recargar');
    await p.goto(url + '#inicio'); await p.waitForSelector('ul.peleas'); cierto((await p.locator('li.pelea').first().textContent()).includes('Marea contra yunque'), 'la pelea no sale en la portada'); await sana('mis peleas');
  });
  caso('armar: sin nombres avisa y con Intro empieza', {}, async ({ p, ir, listo }) => {
    await ir(); await p.click('#armar'); cierto(await p.locator('.falta').count(), 'no avisa'); igual(await p.evaluate(() => document.activeElement.id), 'nombre-A', 'dónde queda el cursor'); await p.keyboard.type('Nira'); await p.click('#armar'); igual(await p.evaluate(() => document.activeElement.id), 'nombre-B', 'dónde queda el cursor');
    await p.keyboard.type('Dargo'); await p.keyboard.press('Enter'); await p.waitForSelector('.linea'); await listo();
  });
  caso('armar: sin Claude escribe la propia app', { sin: ['sample', 'mcp'] }, async ({ p, ir, armar, listo, guardado, estacion, sana }) => {
    await ir(); await armar(); await listo(); const f = (await guardado())[0]; cierto(f.planos.length > 14, `solo ${f.planos.length} planos`); igual(f.planos.filter((x) => x.accion === 'final').length, 1, 'planos finales'); igual(f.planos.filter((x) => x.accion === 'cartel').length, 1, 'carteles'); cierto(!/Nira|Dargo/.test(JSON.stringify([f.luchadores.map((l) => [l.nombre, l.aspectoEn]), f.planos, f.escenario])), 'los nombres escritos aparecen en la pelea');
    await estacion(1); cierto(!(await p.getByRole('button', { name: 'Volver a medir' }).count()), 'ofrece medir sin Claude'); await sana('poder');
  });
  caso('armar: opciones, luchador propio y quién gana', {}, async ({ p, sim, ir, listo, guardado }) => {
    await ir(); await p.fill('#nombre-A', 'Yara Cobalto'); await p.fill('#nombre-B', 'Rufo Paz'); await p.getByRole('button', { name: 'Más opciones' }).click();
    await p.getByRole('switch', { name: 'Yara Cobalto es un personaje mío' }).click(); await p.getByLabel('Cómo es y cómo pelea').fill('Bibliotecaria que pelea con libros de piedra, pelo gris y bata verde'); await p.getByLabel('Lugar de la pelea').fill('Un archivo hundido'); await p.getByRole('radio', { name: /Vertical/ }).or(p.getByRole('button', { name: /Vertical/ })).first().click(); await p.getByRole('radio', { name: 'El segundo' }).or(p.getByRole('button', { name: 'El segundo' })).first().click();
    await p.click('#armar'); await p.waitForSelector('.linea'); await listo(); const f = (await guardado())[0]; igual(f.ajustes.formato, '9:16', 'formato'); igual(f.poder.ganador, 'B', 'ganador elegido'); cierto(sim.pedidos[1].entrada.includes('Un archivo hundido'), 'no llega el lugar'); const reparto = sim.pedidos[1].entrada; cierto(reparto.includes('Bibliotecaria') && reparto.includes('Yara Cobalto'), 'el luchador propio no llega al reparto'); cierto(!reparto.includes('Rufo Paz'), 'se coló el nombre del otro');
  });
  caso('fábrica: detener y seguir sin repetir lo hecho', { ritmo: 60 }, async ({ p, sim, ir, armar, listo }) => {
    await ir(); await armar(); await hasta(() => sim.pedidos.length === 4, 'el segundo acto'); await dormir(250); await p.getByRole('button', { name: 'Detener' }).click(); await p.getByRole('button', { name: 'Seguir desde aquí' }).waitFor(); const antes = await p.locator('.plano').count(); cierto(antes >= 5, 'se perdió el primer acto');
    await p.getByRole('button', { name: 'Seguir desde aquí' }).click(); await listo(30000); igual(await p.locator('.plano').count(), 33, 'planos'); cierto(!sim.pedidos.slice(4).some((x) => x.entrada.startsWith('Eres el juez') || x.entrada.startsWith('Diriges')), 'repitió pasos ya hechos');
  });
  caso('fábrica: si Claude falla se puede seguir', {}, async ({ p, sim, ir, armar, listo }) => {
    sim.fallas.sample.push({ code: 'rate_limited', veces: 1 }); await ir(); await armar(); await p.getByText(/límite de uso/).waitFor(); await p.getByRole('button', { name: 'Seguir sin Claude' }).click(); await listo(); igual(sim.pedidos.length, 1, 'peticiones a Claude');
  });
  caso('fábrica: respuestas rotas se vuelven a pedir una vez', {}, async ({ p, sim, ir, armar, listo, guardado }) => {
    sim.fallas.sample.push({ texto: 'Claro, aquí tienes el análisis de la pelea.', veces: 1 }, { texto: (t) => `Aquí va:\n${t.slice(0, -1)},}`, veces: 1 }); await ir(); await armar(); await listo(); igual((await guardado())[0].planos.length, 33, 'planos'); cierto(sim.pedidos[1].entrada.includes('no se pudo leer'), 'no explicó qué falló');
  });
  caso('fábrica: respuesta cortada a la mitad conserva los planos completos', {}, async ({ p, sim, ir, armar, listo, guardado }) => {
    await ir(); await armar(); await hasta(() => sim.pedidos.length >= 2, 'el reparto'); sim.fallas.sample.push({ texto: (t) => t.slice(0, Math.floor(t.length * 0.62)), veces: 1 }); await listo(); const n = (await guardado())[0].planos.length; cierto(n >= 27 && n < 33, `quedaron ${n} planos`);
  });
  caso('poder: mover barras cambia el resultado y se reescribe', {}, async ({ p, sim, ir, armar, listo, estacion, guardado }) => {
    await ir(); await armar(); await listo(); await estacion(1); await p.getByText('Gana', { exact: false }).first().waitFor(); const antes = await p.locator('.cab h1').textContent();
    for (const eje of ['Fuerza', 'Velocidad', 'Energía', 'Aguante', 'Técnica', 'Estrategia']) await p.getByLabel(new RegExp(`^${eje} de (Dargo|Tobar)`)).fill('100'); await dormir(200); const luego = await p.locator('.cab h1').textContent(); cierto(antes !== luego, `sigue diciendo «${luego}»`);
    await p.getByRole('button', { name: 'Escribir el guion de nuevo con este resultado' }).click(); await p.getByRole('button', { name: 'Escribir de nuevo' }).click(); await hasta(() => sim.pedidos.length > 6, 'el guion nuevo'); await listo(30000); cierto(sim.pedidos.at(-1).entrada.includes('Gana B'), 'el guion no sabe quién gana ahora'); igual((await guardado())[0].poder.ganador, 'B', 'ganador guardado');
  });
  caso('poder: buscar en la web solo si existe', {}, async ({ p, sim, ir, armar, listo, estacion }) => {
    await ir(); await armar(); await listo(); await estacion(1); await p.getByRole('switch', { name: /Buscar datos en la web/ }).click(); await p.getByRole('button', { name: 'Volver a medir' }).click(); await hasta(() => sim.pedidos.length === 7, 'la medida nueva'); cierto(sim.pedidos[6].op.webSearch, 'no buscó en la web'); await p.getByText('Escalas de poder explicadas').waitFor(); igual(await p.locator('a[href^="javascript"]').count(), 0, 'enlaces peligrosos');
  });
  caso('poder: sin búsqueda en la web no la ofrece', { sinWeb: true }, async ({ p, ir, armar, listo, estacion }) => { await ir(); await armar(); await listo(); await estacion(1); igual(await p.getByText('Buscar datos en la web').count(), 0, 'la ofrece'); });
  caso('guion: editar, pedir cambios, mover, quitar y deshacer', {}, async ({ p, sim, ir, armar, listo, guardado, sana }) => {
    await ir(); await armar(); await listo(); await p.getByRole('button', { name: 'Editar el plano 2', exact: true }).click(); const d = p.locator('dialog[open]'); await d.waitFor(); await sana('editar plano');
    await d.getByLabel('Título').fill('La sal en la herida'); await d.getByLabel(/Pide un cambio/).fill('que llueva piedra'); await d.getByRole('button', { name: 'Cambiar' }).click(); await hasta(async () => (await d.getByLabel('Título').inputValue()) === 'Plano corregido', 'el plano corregido'); cierto(sim.pedidos.at(-1).entrada.includes('La sal en la herida'), 'Claude no vio el título nuevo'); await d.getByRole('button', { name: 'Hecho' }).click();
    const n = () => p.locator('.plano').count(); await p.getByRole('button', { name: 'Más opciones del plano 3', exact: true }).click(); await p.getByRole('menuitem', { name: 'Duplicar' }).or(p.getByRole('button', { name: 'Duplicar' })).first().click(); igual(await n(), 34, 'planos tras duplicar'); await p.getByRole('button', { name: 'Deshacer' }).click(); igual(await n(), 33, 'planos tras deshacer'); await p.getByRole('button', { name: 'Rehacer' }).click(); igual(await n(), 34, 'planos tras rehacer');
    await p.getByRole('button', { name: 'Más opciones del plano 1', exact: true }).click(); await p.getByRole('menuitem', { name: 'Quitar' }).or(p.getByRole('button', { name: 'Quitar' })).first().click(); await dormir(150); const si = p.locator('dialog[open]').getByRole('button', { name: 'Quitar' }); if (await si.count()) await si.click(); igual(await n(), 33, 'planos tras quitar'); igual((await guardado())[0].planos.length, 33, 'planos guardados');
  });
  caso('guion: reescribir un acto deja los demás como estaban', {}, async ({ p, sim, ir, armar, listo, guardado }) => {
    await ir(); await armar(); await listo(); const antes = (await guardado())[0].planos; await p.getByRole('button', { name: 'Reescribir este acto' }).nth(1).click(); await hasta(() => sim.pedidos.length === 7, 'la petición'); await hasta(async () => !(await p.locator('.obra').count()), 'el final'); await dormir(300); const luego = (await guardado())[0].planos;
    igual(luego.filter((x) => x.acto !== 1).map((x) => x.id), antes.filter((x) => x.acto !== 1).map((x) => x.id), 'los otros actos'); cierto(luego.filter((x) => x.acto === 1).every((x) => !antes.some((y) => y.id === x.id)), 'el acto no cambió'); igual(luego.map((x) => x.acto), [...luego.map((x) => x.acto)].sort(), 'orden de los actos');
  });
};
