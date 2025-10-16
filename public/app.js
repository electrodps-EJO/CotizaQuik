// ✅ script.js (versión unificada)
import { supabase } from "./supabaseClient.js";

let currentUser = null;

// 🟦 Referencias HTML
const form = document.getElementById('addForm');
const tableBody = document.getElementById('dataTable');
const resultadoDiv = document.getElementById('resultadoCotizacion');
const btnCotizar = document.getElementById('btnCotizar');
const searchInput = document.getElementById('searchInput');
const btnLimpiarFiltro = document.getElementById('btnLimpiarFiltro');
const btnExportarPDF = document.getElementById('btnExportarPDF');
/*
// Cerrar sesión
      document.getElementById("logout-btn").addEventListener("click", async () => {
        await supabase.auth.signOut();
        //window.location.href = "index.html";
      });
*/
// 🟢 Inicialización: verificar usuario
async function initUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    alert("No hay usuario autenticado. Redirigiendo al login...");
    window.location.href = "./index.html";
    return;
  }
  currentUser = data.user;
  console.log("Usuario autenticado:", currentUser.email);
  loadData();
}

// 🟢 Cargar registros del usuario
async function loadData() {
  if (!currentUser) return;
  const { data, error } = await supabase
    .from('listagral')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('item', { ascending: true });

  if (error) {
    console.error("Error cargando datos:", error.message);
    return;
  }
  renderTable(data);
}

// 🟢 Mostrar datos
function renderTable(data) {
  tableBody.innerHTML = '';
  data.forEach(row => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input type="checkbox" class="chkItem" data-id="${row.id}"></td>
      <td>${row.id}</td>
      <td><input type="text" value="${row.item}" data-id="${row.id}" data-field="item"></td>
      <td><input type="text" value="${row.coment}" data-id="${row.id}" data-field="coment"></td>
      <td><input type="number" value="${row.price}" step="0.01" data-id="${row.id}" data-field="price"></td>
      <td><input type="number" value="1" min="1" step="1" class="cantidad" data-id="${row.id}"></td>
      <td>
        <button onclick="updateRow(${row.id})">💾</button>
        <button onclick="deleteRow(${row.id})">🗑️</button>
      </td>
    `;
    tableBody.appendChild(tr);
  });
  applyFilter();
}

// 🟢 Filtro de búsqueda
function applyFilter() {
  const filtro = searchInput.value.toLowerCase();
  const filas = document.querySelectorAll('#dataTable tr');
  filas.forEach(fila => {
    const item = fila.querySelector('input[data-field="item"]').value.toLowerCase();
    const coment = fila.querySelector('input[data-field="coment"]').value.toLowerCase();
    fila.style.display = (item.includes(filtro) || coment.includes(filtro)) ? '' : 'none';
  });
}

searchInput.addEventListener('input', applyFilter);
btnLimpiarFiltro.addEventListener('click', () => {
  searchInput.value = '';
  applyFilter();
});

// 🟢 Agregar nuevo registro
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const item = document.getElementById('item').value.trim();
  const coment = document.getElementById('coment').value.trim();
  const price = parseFloat(document.getElementById('price').value) || 0;

  if (!currentUser) {
    alert("Error: usuario no autenticado.");
    return;
  }

  const { error } = await supabase.from('listagral').insert([
    { item, coment, price, user_id: currentUser.id }
  ]);

  if (error) alert("Error al agregar: " + error.message);
  else {
    form.reset();
    loadData();
    alert("Nuevo Item añadido a la Base de Datos");
  }
});

// 🟢 Actualizar registro
window.updateRow = async function (id) {
  const inputs = document.querySelectorAll(`[data-id="${id}"]`);
  const updates = {};
  inputs.forEach(input => {
    if (input.dataset.field) updates[input.dataset.field] = input.value;
  });

  const { error } = await supabase.from('listagral')
    .update(updates)
    .eq('id', id)
    .eq('user_id', currentUser.id);

  if (error) alert("Error al actualizar: " + error.message);
  else {
    loadData();
    alert("Se modificó el registro");
  }
};

// 🟢 Eliminar registro
window.deleteRow = async function (id) {
  if (!confirm("¿Eliminar este registro?")) return;
  const { error } = await supabase.from('listagral')
    .delete()
    .eq('id', id)
    .eq('user_id', currentUser.id);
  if (error) alert("Error al eliminar: " + error.message);
  else loadData();
};

// 🟢 Cotización seleccionados
btnCotizar.addEventListener('click', () => {
  const filasSeleccionadas = [];
  const valDolar = parseFloat(document.querySelector('#valorDolar').value) || 1;

  document.querySelectorAll('.chkItem:checked').forEach(chk => {
    const id = chk.dataset.id;
    const item = document.querySelector(`input[data-id="${id}"][data-field="item"]`).value;
    const coment = document.querySelector(`input[data-id="${id}"][data-field="coment"]`).value;
    const price = (parseFloat(document.querySelector(`input[data-id="${id}"][data-field="price"]`).value) || 0) * valDolar;
    const cantidad = parseFloat(document.querySelector(`.cantidad[data-id="${id}"]`).value) || 1;
    const subtotal = price * cantidad;
    filasSeleccionadas.push({ item, coment, price, cantidad, subtotal });
  });

  mostrarCotizacion(filasSeleccionadas);
});

// 🟢 Mostrar tabla temporal
function mostrarCotizacion(filas) {
  if (filas.length === 0) {
    resultadoDiv.innerHTML = "<p>No hay ítems seleccionados para cotizar.</p>";
    return;
  }

  let total = 0;
  let html = `
    <table id="tablaCotizacion" border="1" cellspacing="0" cellpadding="5">
      <thead>
        <tr>
          <th>Item</th>
          <th>Comentario</th>
          <th>Precio Unitario</th>
          <th>Cantidad</th>
          <th>Subtotal</th>
        </tr>
      </thead>
      <tbody>
  `;

  filas.forEach(f => {
    total += f.subtotal;
    window.totalCotizacion = total;
    html += `
      <tr>
        <td>${f.item}</td>
        <td>${f.coment}</td>
        <td>$${f.price.toFixed(2)}</td>
        <td>${f.cantidad}</td>
        <td>$${f.subtotal.toFixed(2)}</td>
      </tr>
    `;
  });

  html += `
      </tbody>
      <tfoot>
        <tr>
          <td colspan="4" align="right"><strong>Total:</strong></td>
          <td><strong>$${total.toFixed(2)}</strong></td>
        </tr>
      </tfoot>
    </table>
  `;

  resultadoDiv.innerHTML = html;
}

// Exportar cotización a PDF
btnExportarPDF.addEventListener('click', async () => {
  const numCot = document.getElementById('numCotizacion').value.trim() || 'SIN N°';
  const tituloCot = document.getElementById('tituloCotizacion').value.trim() || 'Cotización';
  const tabla = document.getElementById("tablaCotizacion");

  if (!tabla) {
    alert("Primero generá una cotización antes de exportar.");
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({
    orientation: 'p',
    unit: 'mm',
    format: 'a4'
  });

  // Referencias al perfil
  const titulo = tituloText.value.trim() || '';
  const footer = footerText.value.trim() || '';

  // Margen izquierdo y ancho de página
  const marginLeft = 14;
  const pageWidth = doc.internal.pageSize.getWidth();

  // --- Encabezado ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(titulo, marginLeft, 20);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text(`N° de Cotización: ${numCot}`, marginLeft, 30);
  doc.text(`${tituloCot}`, marginLeft, 38);

  // --- Tabla ---
  doc.autoTable({
    html: tabla,
    startY: 50,
    theme: 'striped',
    styles: { fontSize: 10, cellPadding: 3 },
    headStyles: { fillColor: [52, 152, 219], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 245, 245] },
    margin: { left: marginLeft, right: marginLeft }
  });

// --- Total ---
const finalY = doc.lastAutoTable.finalY + 10;
doc.setFontSize(12);
doc.setFont('helvetica', 'bold');
const totalText = `Total: $${window.totalCotizacion.toFixed(2)}`;
const totalWidth = doc.getTextWidth(totalText);
doc.text(totalText, pageWidth - marginLeft - totalWidth, finalY); // alineado a la derecha

// --- Notas ---
const notas = document.getElementById('notas')?.value.trim();
let nextY = finalY; // para ir calculando la posición siguiente

if (notas) {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(50);

  const notasY = finalY + 10;
  doc.text('Notas:', marginLeft, notasY);

  const notasTexto = doc.splitTextToSize(notas, pageWidth - marginLeft * 2);
  doc.text(notasTexto, marginLeft, notasY + 7);

  // calculamos hasta dónde llega el bloque de notas
  nextY = notasY + 7 + (notasTexto.length * 6);
} else {
  nextY = finalY;
}

// --- Línea separadora ---
doc.setDrawColor(180);
doc.setLineWidth(0.3);
doc.line(marginLeft, nextY + 7, pageWidth - marginLeft, nextY + 7);

// --- Footer ---
if (footer) {
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(10);
  doc.setTextColor(100);
  const footerWidth = doc.getTextWidth(footer);
  doc.text(footer, pageWidth - marginLeft - footerWidth, nextY + 15); // alineado a derecha
}

  // Guardar PDF
  doc.save(`Cotizacion_${numCot}.pdf`);
});

//-----
async function toBase64(url) {
  const response = await fetch(url);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// 🚀 Inicializar
initUser();

// ==========================
// --- PERFIL DE USUARIO ---
// ==========================

//Referencias a elementos
const userEmail = document.getElementById("user-email");
const tituloText = document.getElementById("tituloText");
const footerText = document.getElementById("footerText");
const saveProfileBtn = document.getElementById("saveProfileBtn");

// 🔹 Verificar sesión actual
async function getUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    console.log("No hay sesión activa");
    return null;
  }
  return data.user;
}

//Cargar perfil al entrar
async function loadProfile() {
  const user = await getUser();
  if (!user) return;

  userEmail.textContent = user.email;

  const { data, error } = await supabase
    .from("profiles")
    .select("titulo_text, footer_text")
    .eq("id", user.id)
    .single();

  if (error && error.code !== "PGRST116") {
    console.error("Error al cargar perfil:", error.message);
    return;
  }

  if (data) {
    if (data.titulo_text) tituloText.value = data.titulo_text;
    if (data.footer_text) footerText.value = data.footer_text;
  }
}

//Guardar perfil
async function saveProfile() {
  const user = await getUser();
  if (!user) return alert("Debe iniciar sesión");

  const updates = {
    id: user.id,
    titulo_text: tituloText.value,
    footer_text: footerText.value
  };

  const { error } = await supabase.from("profiles").upsert(updates);

  if (error) {
    console.error("Error al guardar perfil:", error.message);
    alert("Error al guardar configuración");
  } else {
    alert("Configuración guardada correctamente");
  }
}

saveProfileBtn.addEventListener("click", saveProfile);

// Al cargar la página
loadProfile();
