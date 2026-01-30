const API_URL = 'http://localhost:3000/api';

/**
 * Cambia la visibilidad entre las secciones del Dashboard
 */
function showSection(sectionId) {
    // 1. Lista de todos los contenedores principales
    const sectionIds = ['dashboardSection', 'productsSection', 'bulkUploadSection', 'settingsSection'];
    
    // 2. Ocultar todos
    sectionIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });

    // 3. Mostrar el seleccionado
    const target = document.getElementById(sectionId + 'Section');
    if (target) {
        target.classList.remove('hidden');
    }

    // 4. Actualizar estado visual de los botones del sidebar
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active', 'bg-gray-100');
    });
    
    const activeBtn = document.querySelector(`[onclick="showSection('${sectionId}')"]`);
    if (activeBtn) {
        activeBtn.classList.add('active', 'bg-gray-100');
    }

    // 5. Cargar datos específicos si es la sección de Publicaciones
    if (sectionId === 'products') {
        loadPublications();
    }
}

/**
 * Carga los productos reales en la tabla de Publicaciones
 */
async function loadPublications() {
    const tableBody = document.getElementById('fullProductsTableBody');
    tableBody.innerHTML = '<tr><td colspan="5" class="text-center py-10"><div class="spinner mx-auto"></div></td></tr>';

    try {
        const response = await fetch(`${API_URL}/products`);
        const data = await response.json();

        if (data.success && data.products.length > 0) {
            tableBody.innerHTML = data.products.map(p => `
                <tr>
                    <td><img src="${p.thumbnail || 'https://via.placeholder.com/50'}" class="w-10 h-10 rounded border object-cover"></td>
                    <td class="font-mono text-xs text-blue-600">${p.meli_item_id || 'N/A'}</td>
                    <td class="font-medium">${p.title}</td>
                    <td>
                        <span class="text-xs text-gray-500 flex items-center gap-1">
                            <i class="fas fa-truck text-gray-400"></i>
                            ${p.shipping_mode === 'me2' ? 'Mercado Envíos' : 'Acordar con vendedor'}
                        </span>
                    </td>
                    <td>
                        <span class="badge ${p.status === 'active' ? 'badge-active' : 'badge-paused'}">
                            ${p.status}
                        </span>
                    </td>
                </tr>
            `).join('');
        } else {
            tableBody.innerHTML = '<tr><td colspan="5" class="text-center py-10 text-gray-400">No hay publicaciones registradas.</td></tr>';
        }
    } catch (error) {
        tableBody.innerHTML = '<tr><td colspan="5" class="text-center py-10 text-red-500">Error al conectar con la base de datos Upcelly.</td></tr>';
    }
}
/**
 * Verifica si venimos de una redirección de Mercado Libre
 */
function checkUrlStatus() {
    const params = new URLSearchParams(window.location.search);
    const status = params.get('status');
    
    if (status === 'success') {
        alert('✅ ¡Cuenta de Mercado Libre Ecuador vinculada con éxito!');
        // Limpiamos la URL para que no salga el mensaje cada vez que recargues
        window.history.replaceState({}, document.title, "/#settings");
    } else if (status === 'error') {
        alert('❌ Hubo un error al vincular la cuenta. Inténtalo de nuevo.');
        window.history.replaceState({}, document.title, "/#settings");
    }
}

// Llama a esta función dentro de tu DOMContentLoaded
document.addEventListener('DOMContentLoaded', () => {
    checkUrlStatus(); // <--- Agrega esto
    checkConnection();
});
/**
 * Verifica estado de conexión con Mercado Libre MEC
 */
async function checkConnection() {
    // 1. Capturamos los elementos por su ID
    const statusText = document.getElementById('statusText');
    const statusDot = document.getElementById('statusDot');

    try {
        const response = await fetch('/api/auth/status');
        const data = await response.json();

        if (data.connected) {
            // 2. Si hay conexión, cambiamos AMBOS
            if (statusText) {
                statusText.innerText = "Conectado";
                statusText.classList.replace('text-gray-600', 'text-green-600');
            }
            if (statusDot) {
                statusDot.className = "w-2 h-2 bg-green-500 rounded-full shadow-[0_0_5px_#22c55e]";
            }
        } else {
            // 3. Si no hay conexión, mostramos el error
            if (statusText) statusText.innerText = "Sin conexión";
            if (statusDot) statusDot.className = "w-2 h-2 bg-red-500 rounded-full";
        }
    } catch (error) {
        console.error("Error al verificar:", error);
    }
}

function connectMercadoLibre() {
    window.location.href = `${API_URL}/auth/meli`;
}
/**
 * UPCELLY - Lógica del Dashboard
 */

async function loadDashboardStats() {
    // 1. Elementos del UI
    const storeNameEl = document.getElementById('storeName');
    const activeProductsEl = document.getElementById('statsActiveProducts');
    const totalSalesEl = document.getElementById('statsTotalSales');
    const noPhotoEl = document.getElementById('statsTotalStock');
    const inactiveValEl = document.getElementById('statsFreeShipping'); 

    // Etiquetas para cambio de texto
    const stockLabel = document.getElementById('statsStockLabel');
    const inactiveLabel = document.getElementById('statsInactiveLabel');
    const inactiveIcon = document.getElementById('statsInactiveIcon');
    const inactiveFooter = document.getElementById('statsInactiveFooter');

    try {
        const response = await fetch('/api/dashboard');
        const result = await response.json();

        if (result.success) {
            const { realTime, summary, sin_fotos, productos_desactivados } = result.data;

            // Actualizar Nombre de Tienda (Nickname Meli)
            if (storeNameEl && realTime.seller_name !== 'No vinculado') {
                storeNameEl.innerText = realTime.seller_name;
            }

            // Cuadro 1: Activos en Mercado Libre
            if (activeProductsEl) activeProductsEl.innerText = realTime.live_active_products || 0;

            // Cuadro 2: Ventas Totales
            if (totalSalesEl) totalSalesEl.innerText = realTime.live_sales || 0;

            // Cuadro 3: Sin Fotos (Transformación de "Stock Total")
            if (stockLabel) stockLabel.innerText = "Sin Imágenes";
            if (noPhotoEl) {
                noPhotoEl.innerText = sin_fotos || 0;
                noPhotoEl.className = sin_fotos > 0 ? "text-3xl font-bold text-red-600" : "text-3xl font-bold text-green-600";
            }

            // Cuadro 4: Desactivados (Transformación de "Envío Gratis")
            if (inactiveLabel) inactiveLabel.innerText = "Prod. Desactivados";
            if (inactiveIcon) inactiveIcon.className = "fas fa-ban text-orange-600";
            if (inactiveFooter) inactiveFooter.innerText = "Pausados, Cerrados o Borradores";
            
            if (inactiveValEl) {
                inactiveValEl.innerText = productos_desactivados || 0;
                inactiveValEl.className = productos_desactivados > 0 ? "text-3xl font-bold text-orange-600" : "text-3xl font-bold text-gray-900";
            }
        }
    } catch (error) {
        console.error("Error cargando dashboard:", error);
    }
}

// Modifica tu inicializador para que cargue las estadísticas al arrancar
document.addEventListener('DOMContentLoaded', () => {
    // Primero verificamos conexión y luego cargamos datos
    checkConnection().then(() => {
        loadDashboardStats();
    });
});

// Inicio
document.addEventListener('DOMContentLoaded', () => {
    checkConnection();
});