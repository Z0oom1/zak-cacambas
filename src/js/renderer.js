const { ipcRenderer } = require('electron');

// --- DADOS (Mock) ---
const DB = {
    clientes: [
        { id: 1, nome: 'Construtora Alpha' },
        { id: 2, nome: 'Residencial Flores' },
        { id: 3, nome: 'Obras & Cia' }
    ],
    cacambas: []
};

let map;
let tempLocal = null;
let ctxTargetId = null;

const renderer = {
    controle: (acao) => ipcRenderer.send('janela-controle', acao),

    // --- 1. NAVEGAÇÃO ---
    navegar: (pagina) => {
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        const btn = Array.from(document.querySelectorAll('.nav-btn')).find(b => b.onclick.toString().includes(pagina));
        if (btn) btn.classList.add('active');

        document.querySelectorAll('.content-panel').forEach(p => p.classList.add('hidden'));
        if (pagina !== 'mapa') {
            const painel = document.getElementById(`view-${pagina}`);
            if (painel) {
                painel.classList.remove('hidden');
                renderer.renderLista();
            }
        }
    },

    // --- 2. MAPA E GPS ---
    iniciarMapa: () => {
        // Inicia mapa (Centro SP por padrão)
        map = L.map('map-layer', { zoomControl: false }).setView([-23.5505, -46.6333], 13);
        
        L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
            attribution: '© OpenStreetMap', maxZoom: 19
        }).addTo(map);

        // --- LOCALIZAÇÃO EM TEMPO REAL ---
        map.locate({ setView: true, maxZoom: 16, watch: true, enableHighAccuracy: true });

        // Quando acha a localização
        map.on('locationfound', (e) => {
            // Cria um pino especial "VOCÊ ESTÁ AQUI"
            const userIcon = L.divIcon({
                className: 'user-pin',
                html: `<div style="width:14px; height:14px; background:#007AFF; border:2px solid white; border-radius:50%; box-shadow:0 0 0 10px rgba(0,122,255,0.2);"></div>`,
                iconSize: [14, 14]
            });
            // Remove marcador anterior de usuário se houver
            map.eachLayer(l => { if (l.options && l.options.isUser) map.removeLayer(l); });
            L.marker(e.latlng, { icon: userIcon, isUser: true }).addTo(map).bindPopup("Sua Localização").openPopup();
        });

        // Clique no mapa
        map.on('click', (e) => {
            if (document.body.classList.contains('crosshair')) {
                tempLocal = e.latlng;
                document.getElementById('geo-status').innerHTML = `<b>Local Definido!</b>`;
                document.getElementById('geo-status').style.color = '#10B981';
                
                renderer.cancelarSelecao();
                document.getElementById('modal-overlay').classList.remove('hidden'); // Reabre o modal
            } else {
                document.getElementById('ctx-menu').classList.add('hidden');
            }
        });
    },

    // --- 3. MODAIS ---
    abrirModalAdd: () => {
        const sel = document.getElementById('inp-cliente');
        sel.innerHTML = '<option value="">Selecione...</option>' + 
            DB.clientes.map(c => `<option value="${c.id}">${c.nome}</option>`).join('');

        document.getElementById('inp-dia-venc').value = '';
        document.getElementById('geo-status').innerText = 'Pendente';
        document.getElementById('geo-status').style.color = '#6B7280';
        tempLocal = null;

        document.getElementById('modal-overlay').classList.remove('hidden');
    },

    fecharModais: () => {
        document.getElementById('modal-overlay').classList.add('hidden');
        document.getElementById('ctx-menu').classList.add('hidden');
    },

    selecionarLocal: () => {
        document.getElementById('modal-overlay').classList.add('hidden'); // Esconde para mostrar o mapa
        document.body.classList.add('crosshair');
        document.getElementById('toast-action').classList.remove('hidden');
    },

    cancelarSelecao: () => {
        document.body.classList.remove('crosshair');
        document.getElementById('toast-action').classList.add('hidden');
    },

    salvarFormulario: () => {
        const cli = document.getElementById('inp-cliente').value;
        const dia = document.getElementById('inp-dia-venc').value;
        const valor = document.getElementById('inp-valor').value;

        if (!cli || !dia || !tempLocal) {
            alert("Preencha todos os campos e selecione o local no mapa.");
            return;
        }

        const nova = {
            id: Math.floor(Math.random() * 9000) + 1000,
            clienteId: parseInt(cli),
            diaVenc: parseInt(dia),
            valor: parseFloat(valor),
            lat: tempLocal.lat,
            lng: tempLocal.lng,
            pago: false
        };

        DB.cacambas.push(nova);
        renderer.renderPinos();
        renderer.fecharModais();
    },

    // --- 4. RENDERIZAÇÃO ---
    renderPinos: () => {
        // Remove pinos de caçambas (mantém o do usuário)
        map.eachLayer(l => { 
            if (l instanceof L.Marker && !l.options.isUser) map.removeLayer(l); 
        });

        DB.cacambas.forEach(c => {
            const st = renderer.calcStatus(c);
            
            // Pino Caçamba
            const html = `<div style="width:16px; height:16px; background:${st.cor}; border:3px solid white; border-radius:50%; box-shadow:0 2px 5px rgba(0,0,0,0.3);"></div>`;
            const icon = L.divIcon({ className: 'pin', html: html, iconSize: [16,16] });

            const m = L.marker([c.lat, c.lng], { icon: icon }).addTo(map);

            m.bindPopup(`<b>Caçamba #${c.id}</b><br>Vence dia: ${c.diaVenc}<br>Status: <b style="color:${st.cor}">${st.texto}</b>`);

            m.on('contextmenu', (e) => {
                L.DomEvent.stopPropagation(e);
                ctxTargetId = c.id;
                const menu = document.getElementById('ctx-menu');
                menu.style.left = e.originalEvent.pageX + 'px';
                menu.style.top = e.originalEvent.pageY + 'px';
                menu.classList.remove('hidden');
                document.getElementById('ctx-id').innerText = '#' + c.id;
            });
        });
    },

    renderLista: () => {
        const tb = document.getElementById('lista-gestao');
        tb.innerHTML = DB.cacambas.map(c => {
            const st = renderer.calcStatus(c);
            const cli = DB.clientes.find(x => x.id === c.clienteId)?.nome;
            return `
                <tr>
                    <td><span style="color:${st.cor}; font-weight:bold">● ${st.texto}</span></td>
                    <td>#${c.id}</td>
                    <td>${cli}</td>
                    <td>Dia ${c.diaVenc}</td>
                    <td>
                        <button onclick="map.flyTo([${c.lat},${c.lng}], 16); renderer.navegar('mapa')" style="cursor:pointer; border:none; background:none; color:blue;">Ver</button>
                    </td>
                </tr>
            `;
        }).join('');
    },

    calcStatus: (c) => {
        if(c.pago) return { cor: '#10B981', texto: 'Pago' };
        const hoje = new Date().getDate();
        if(hoje > c.diaVenc) return { cor: '#EF4444', texto: 'Atrasado' };
        if(c.diaVenc - hoje <= 5) return { cor: '#F59E0B', texto: 'A Vencer' };
        return { cor: '#6B7280', texto: 'Em dia' };
    },

    acaoCtx: (tipo) => {
        const idx = DB.cacambas.findIndex(x => x.id === ctxTargetId);
        if(idx === -1) return;

        if(tipo === 'excluir') DB.cacambas.splice(idx, 1);
        if(tipo === 'pagar') DB.cacambas[idx].pago = true;

        renderer.renderPinos();
        renderer.renderLista();
        document.getElementById('ctx-menu').classList.add('hidden');
    }
};

window.addEventListener('DOMContentLoaded', () => {
    renderer.iniciarMapa();
    window.renderer = renderer;
});