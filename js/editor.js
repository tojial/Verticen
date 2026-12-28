// Editor del catálogo: lee y guarda directo en la tabla "catalogo" de Supabase
let cat = [];
let pagCat = 1;
const POR_PAG = 50;
const PRECIOS = ['unidad', 'cuarta', 'media', 'docena', 'caja', 'display', 'mayor'];
const escC = t => String(t ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const filaAviso = t => { document.getElementById('c-filas').innerHTML = `<tr><td colspan="12">${escC(t)}</td></tr>`; };

async function cargarCat() {
  filaAviso('Cargando...');
  const todo = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await db.from('catalogo').select('*').order('id').range(desde, desde + 999);
    if (error) { cat = []; return filaAviso('No se pudo cargar: ' + error.message); }
    todo.push(...data);
    if (data.length < 1000) break;
  }
  cat = todo;
  if (!cat.length) return filaAviso('La tabla catalogo está vacía. Ejecuta supabase_catalogo.sql en Supabase.');
  pintarCat();
}

function filtrados() {
  const q = document.getElementById('c-buscar').value.toLowerCase();
  return cat.filter(p => (p.codigo + ' ' + p.nombre).toLowerCase().includes(q));
}

function pintarCat() {
  const campos = ['codigo', 'nombre', 'categoria', ...PRECIOS];
  const lista = filtrados();
  const total = Math.max(1, Math.ceil(lista.length / POR_PAG));
  pagCat = Math.min(Math.max(pagCat, 1), total);
  document.getElementById('c-pagina').textContent = `Página ${pagCat} de ${total} (${lista.length} productos)`;
  document.getElementById('c-filas').innerHTML = lista.slice((pagCat - 1) * POR_PAG, pagCat * POR_PAG).map(p => `<tr>
    <td><a href="${escC(p.imagen)}" target="_blank"><img class="mini" src="${escC(p.imagen)}" alt="Foto" loading="lazy"></a></td>
    ${campos.map((k, i) => `<td><input ${i > 2 ? 'type="number" min="0" step="0.01" style="width:90px"' : 'style="min-width:110px"'} value="${escC(p[k])}" onchange="cambiarProd(${p.id},'${k}',this.value)"></td>`).join('')}
    <td>${p.revisar ? '⚠ Revisar precio ' : ''}<button class="peligro" onclick="borrarProd(${p.id})">Eliminar</button></td></tr>`).join('');
}

function irPagina(paso) { pagCat += paso; pintarCat(); }

async function cambiarProd(id, k, v) {
  const valor = PRECIOS.includes(k) ? (v === '' ? null : Number(v)) : v;
  const { data, error } = await db.from('catalogo').update({ [k]: valor, revisar: false }).eq('id', id).select();
  if (error || !data.length) { alert('No se guardó: ' + (error ? error.message : 'sin permiso, vuelve a iniciar sesión')); return pintarCat(); }
  Object.assign(cat.find(p => p.id === id), data[0]);
  pintarCat();
}

async function borrarProd(id) {
  if (!confirm('¿Eliminar este producto? Se borra de la tienda y no se puede deshacer.')) return;
  const { data, error } = await db.from('catalogo').delete().eq('id', id).select();
  if (error || !data.length) return alert('No se eliminó: ' + (error ? error.message : 'sin permiso'));
  cat = cat.filter(p => p.id !== id);
  pintarCat();
}

async function nuevoProd() {
  const nuevo = { id: Math.max(0, ...cat.map(p => p.id)) + 1, codigo: 'NUEVO', nombre: 'Producto nuevo', categoria: 'Otros', imagen: 'img/p001.jpg', pagina: 1 };
  const { data, error } = await db.from('catalogo').insert([nuevo]).select();
  if (error) return alert('No se agregó: ' + error.message);
  cat.unshift(data[0]);
  document.getElementById('c-buscar').value = '';
  pagCat = 1;
  pintarCat();
}

// Copia de respaldo para la tienda
function bajarCat() {
  if (!cat.length) return alert('Primero carga el catálogo.');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['window.PRODUCTOS = ' + JSON.stringify([...cat].sort((x, y) => x.id - y.id), null, 1) + ';\n'], { type: 'text/javascript' }));
  a.download = 'productos.js'; a.click();
}

document.getElementById('tab-cat').addEventListener('click', cargarCat);
