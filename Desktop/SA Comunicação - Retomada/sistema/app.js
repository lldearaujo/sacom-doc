// Sistema de Gestão de Vendas - SA Comunicação
// Backend em Python (FastAPI) + sincronização básica com LocalStorage

const API_BASE_URL = 'http://localhost:8000';

// Inicialização (apenas Documentos)
document.addEventListener('DOMContentLoaded', async function() {
    setupNavigation();
    loadDocuments();
});

// Dados em memória (sincronizados com a API) - mantidos para compatibilidade futura,
// mas não são usados quando apenas a aba de Documentos está ativa.
let leads = [];
let clientes = [];
let contratos = [];
let metaMensal = parseFloat(localStorage.getItem('metaMensal')) || 50000;
let vagas = [];
let candidatos = [];
let checklistModelosCache = {}; // por tipo (ex.: prospeccao)

async function loadInitialDataFromApi() {
    try {
        const [leadsRes, clientesRes, contratosRes, vagasRes, candidatosRes] = await Promise.all([
            fetch(`${API_BASE_URL}/leads`),
            fetch(`${API_BASE_URL}/clientes`),
            fetch(`${API_BASE_URL}/contratos`),
            fetch(`${API_BASE_URL}/vagas`),
            fetch(`${API_BASE_URL}/candidatos`),
        ]);

        if (leadsRes.ok) {
            leads = await leadsRes.json();
            localStorage.setItem('leads', JSON.stringify(leads));
        } else {
            leads = JSON.parse(localStorage.getItem('leads')) || [];
        }

        if (clientesRes.ok) {
            clientes = await clientesRes.json();
            localStorage.setItem('clientes', JSON.stringify(clientes));
        } else {
            clientes = JSON.parse(localStorage.getItem('clientes')) || [];
        }

        if (contratosRes.ok) {
            contratos = await contratosRes.json();
            localStorage.setItem('contratos', JSON.stringify(contratos));
        } else {
            contratos = JSON.parse(localStorage.getItem('contratos')) || [];
        }

        if (vagasRes.ok) {
            vagas = await vagasRes.json();
            localStorage.setItem('vagas', JSON.stringify(vagas));
        } else {
            vagas = JSON.parse(localStorage.getItem('vagas')) || [];
        }

        if (candidatosRes.ok) {
            candidatos = await candidatosRes.json();
            localStorage.setItem('candidatos', JSON.stringify(candidatos));
        } else {
            candidatos = JSON.parse(localStorage.getItem('candidatos')) || [];
        }
    } catch (e) {
        // Se a API não estiver acessível, usa apenas o localStorage
        leads = JSON.parse(localStorage.getItem('leads')) || [];
        clientes = JSON.parse(localStorage.getItem('clientes')) || [];
        contratos = JSON.parse(localStorage.getItem('contratos')) || [];
        vagas = JSON.parse(localStorage.getItem('vagas')) || [];
        candidatos = JSON.parse(localStorage.getItem('candidatos')) || [];
    }
}

// Inicialização
async function initializeApp() {
    const metaInput = prompt('Digite a meta mensal de receita (R$):', metaMensal);
    if (metaInput) {
        metaMensal = parseFloat(metaInput) || metaMensal;
        localStorage.setItem('metaMensal', metaMensal);
    }
    document.getElementById('meta-mes').textContent = metaMensal.toLocaleString('pt-BR', {minimumFractionDigits: 2});
}

// Navegação
function setupNavigation() {
    const navButtons = document.querySelectorAll('.nav-btn');
    navButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const page = this.getAttribute('data-page');
            showPage(page);
            navButtons.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
        });
    });
}

function showPage(pageId) {
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    document.getElementById(pageId).classList.add('active');
}

// Dashboard
function loadDashboard() {
    const hoje = new Date();
    const mesAtual = hoje.getMonth();
    const anoAtual = hoje.getFullYear();

    // Calcular receita do mês
    const receitaMes = contratos
        .filter(c => {
            const inicio = new Date(c.dataInicio);
            return inicio.getMonth() === mesAtual && inicio.getFullYear() === anoAtual;
        })
        .reduce((sum, c) => sum + parseFloat(c.valorMensal || 0), 0);

    // Calcular vendas do mês
    const vendasMes = contratos.filter(c => {
        const inicio = new Date(c.dataInicio);
        return inicio.getMonth() === mesAtual && inicio.getFullYear() === anoAtual;
    }).length;

    // Calcular novos clientes
    const novosClientes = clientes.filter(c => {
        const cadastro = new Date(c.dataCadastro);
        return cadastro.getMonth() === mesAtual && cadastro.getFullYear() === anoAtual;
    }).length;

    // Calcular pipeline
    const pipelineTotal = leads
        .filter(l => ['qualificado', 'apresentacao', 'negociacao'].includes(l.status))
        .reduce((sum, l) => sum + parseFloat(l.valorEstimado || 0), 0);

    const numOportunidades = leads.filter(l => 
        ['qualificado', 'apresentacao', 'negociacao'].includes(l.status)
    ).length;

    // Calcular taxa de conversão
    const propostas = leads.filter(l => l.status === 'apresentacao' || l.status === 'negociacao').length;
    const fechadas = leads.filter(l => l.status === 'fechado').length;
    const taxaConversao = propostas > 0 ? (fechadas / propostas * 100).toFixed(1) : 0;

    // Atualizar UI
    document.getElementById('receita-mes').textContent = 
        receitaMes.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
    document.getElementById('vendas-mes').textContent = vendasMes;
    document.getElementById('novos-clientes').textContent = novosClientes;
    document.getElementById('pipeline-total').textContent = 
        pipelineTotal.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
    document.getElementById('num-oportunidades').textContent = numOportunidades;
    document.getElementById('taxa-conversao').textContent = taxaConversao + '%';

    // Progress bar
    const progress = (receitaMes / metaMensal * 100);
    document.getElementById('progress-receita').style.width = Math.min(progress, 100) + '%';

    // Funil
    document.getElementById('funil-leads').textContent = leads.length;
    document.getElementById('funil-qualificados').textContent = 
        leads.filter(l => l.status === 'qualificado' || ['apresentacao', 'negociacao', 'fechado'].includes(l.status)).length;
    document.getElementById('funil-propostas').textContent = 
        leads.filter(l => l.status === 'apresentacao' || l.status === 'negociacao').length;
    document.getElementById('funil-negociacao').textContent = 
        leads.filter(l => l.status === 'negociacao').length;
    document.getElementById('funil-fechadas').textContent = 
        leads.filter(l => l.status === 'fechado').length;
}

// Leads
function loadLeads() {
    const tbody = document.getElementById('leads-table-body');
    tbody.innerHTML = '';

    leads.forEach((lead, index) => {
        const row = document.createElement('tr');
        const statusClass = lead.score >= 30 ? 'status-quente' : 
                           lead.score >= 20 ? 'status-morno' : 'status-frio';
        
        row.innerHTML = `
            <td>${lead.empresa || '-'}</td>
            <td>${lead.contato || '-'}</td>
            <td><span class="status-badge ${statusClass}">${lead.status || 'prospeccao'}</span></td>
            <td>${lead.score || 0}/40</td>
            <td>${lead.origem || '-'}</td>
            <td>${formatDate(lead.data)}</td>
            <td>
                <button class="btn-action" onclick="editLead(${index})">Editar</button>
                <button class="btn-action btn-danger" onclick="deleteLead(${index})">Excluir</button>
                ${lead.id ? `<button class="btn-action" onclick="openProspeccaoChecklist(${index})">Checklist</button>` : ''}
            </td>
        `;
        tbody.appendChild(row);
    });
}

function showAddLeadModal() {
    const modalBody = document.getElementById('modal-body');
    modalBody.innerHTML = `
        <h2>Novo Lead</h2>
        <form id="lead-form" onsubmit="saveLead(event)">
            <div class="form-group">
                <label>Empresa *</label>
                <input type="text" name="empresa" required>
            </div>
            <div class="form-group">
                <label>Contato *</label>
                <input type="text" name="contato" required>
            </div>
            <div class="form-group">
                <label>Telefone</label>
                <input type="text" name="telefone">
            </div>
            <div class="form-group">
                <label>E-mail</label>
                <input type="email" name="email">
            </div>
            <div class="form-group">
                <label>Status</label>
                <select name="status">
                    <option value="prospeccao">Prospecção</option>
                    <option value="qualificado">Qualificado</option>
                    <option value="apresentacao">Apresentação</option>
                    <option value="negociacao">Negociação</option>
                    <option value="fechado">Fechado</option>
                </select>
            </div>
            <div class="form-group">
                <label>Score (0-40)</label>
                <input type="number" name="score" min="0" max="40" value="0">
            </div>
            <div class="form-group">
                <label>Valor Estimado (R$)</label>
                <input type="number" name="valorEstimado" step="0.01" value="0">
            </div>
            <div class="form-group">
                <label>Origem</label>
                <select name="origem">
                    <option value="prospeccao-direta">Prospecção Direta</option>
                    <option value="indicacao">Indicação</option>
                    <option value="evento">Evento</option>
                    <option value="marketing-digital">Marketing Digital</option>
                    <option value="parceria">Parceria</option>
                </select>
            </div>
            <div class="form-group">
                <label>Observações</label>
                <textarea name="observacoes"></textarea>
            </div>
            <div class="form-actions">
                <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                <button type="submit" class="btn-primary">Salvar</button>
            </div>
        </form>
    `;
    document.getElementById('modal-overlay').classList.add('active');
}

function saveLead(event) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);
    
    const lead = {
        empresa: formData.get('empresa'),
        contato: formData.get('contato'),
        telefone: formData.get('telefone'),
        email: formData.get('email'),
        status: formData.get('status'),
        score: parseInt(formData.get('score')),
        valorEstimado: parseFloat(formData.get('valorEstimado')),
        origem: formData.get('origem'),
        observacoes: formData.get('observacoes'),
        data: new Date().toISOString()
    };

    fetch(`${API_BASE_URL}/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lead)
    }).then(res => res.json())
      .then(saved => {
        leads.push(saved);
        localStorage.setItem('leads', JSON.stringify(leads));
        closeModal();
        loadLeads();
        loadDashboard();
        loadPipeline();
      }).catch(() => {
        // fallback local se API falhar
        leads.push(lead);
        localStorage.setItem('leads', JSON.stringify(leads));
        closeModal();
        loadLeads();
        loadDashboard();
        loadPipeline();
      });
}

function editLead(index) {
    const lead = leads[index];
    const modalBody = document.getElementById('modal-body');
    modalBody.innerHTML = `
        <h2>Editar Lead</h2>
        <form id="lead-form" onsubmit="updateLead(event, ${index})">
            <div class="form-group">
                <label>Empresa *</label>
                <input type="text" name="empresa" value="${lead.empresa || ''}" required>
            </div>
            <div class="form-group">
                <label>Contato *</label>
                <input type="text" name="contato" value="${lead.contato || ''}" required>
            </div>
            <div class="form-group">
                <label>Telefone</label>
                <input type="text" name="telefone" value="${lead.telefone || ''}">
            </div>
            <div class="form-group">
                <label>E-mail</label>
                <input type="email" name="email" value="${lead.email || ''}">
            </div>
            <div class="form-group">
                <label>Status</label>
                <select name="status">
                    <option value="prospeccao" ${lead.status === 'prospeccao' ? 'selected' : ''}>Prospecção</option>
                    <option value="qualificado" ${lead.status === 'qualificado' ? 'selected' : ''}>Qualificado</option>
                    <option value="apresentacao" ${lead.status === 'apresentacao' ? 'selected' : ''}>Apresentação</option>
                    <option value="negociacao" ${lead.status === 'negociacao' ? 'selected' : ''}>Negociação</option>
                    <option value="fechado" ${lead.status === 'fechado' ? 'selected' : ''}>Fechado</option>
                </select>
            </div>
            <div class="form-group">
                <label>Score (0-40)</label>
                <input type="number" name="score" min="0" max="40" value="${lead.score || 0}">
            </div>
            <div class="form-group">
                <label>Valor Estimado (R$)</label>
                <input type="number" name="valorEstimado" step="0.01" value="${lead.valorEstimado || 0}">
            </div>
            <div class="form-group">
                <label>Origem</label>
                <select name="origem">
                    <option value="prospeccao-direta" ${lead.origem === 'prospeccao-direta' ? 'selected' : ''}>Prospecção Direta</option>
                    <option value="indicacao" ${lead.origem === 'indicacao' ? 'selected' : ''}>Indicação</option>
                    <option value="evento" ${lead.origem === 'evento' ? 'selected' : ''}>Evento</option>
                    <option value="marketing-digital" ${lead.origem === 'marketing-digital' ? 'selected' : ''}>Marketing Digital</option>
                    <option value="parceria" ${lead.origem === 'parceria' ? 'selected' : ''}>Parceria</option>
                </select>
            </div>
            <div class="form-group">
                <label>Observações</label>
                <textarea name="observacoes">${lead.observacoes || ''}</textarea>
            </div>
            <div class="form-actions">
                <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                <button type="submit" class="btn-primary">Atualizar</button>
            </div>
        </form>
    `;
    document.getElementById('modal-overlay').classList.add('active');
}

function updateLead(event, index) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);
    
    const existing = leads[index];
    const updated = {
        ...existing,
        empresa: formData.get('empresa'),
        contato: formData.get('contato'),
        telefone: formData.get('telefone'),
        email: formData.get('email'),
        status: formData.get('status'),
        score: parseInt(formData.get('score')),
        valorEstimado: parseFloat(formData.get('valorEstimado')),
        origem: formData.get('origem'),
        observacoes: formData.get('observacoes')
    };

    const id = existing.id;
    if (id) {
        fetch(`${API_BASE_URL}/leads/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updated)
        }).then(res => res.json())
          .then(saved => {
            leads[index] = saved;
            localStorage.setItem('leads', JSON.stringify(leads));
            closeModal();
            loadLeads();
            loadDashboard();
            loadPipeline();
          }).catch(() => {
            leads[index] = updated;
            localStorage.setItem('leads', JSON.stringify(leads));
            closeModal();
            loadLeads();
            loadDashboard();
            loadPipeline();
          });
    } else {
        leads[index] = updated;
        localStorage.setItem('leads', JSON.stringify(leads));
        closeModal();
        loadLeads();
        loadDashboard();
        loadPipeline();
    }
}

function deleteLead(index) {
    if (confirm('Tem certeza que deseja excluir este lead?')) {
        const existing = leads[index];
        const id = existing && existing.id;
        if (id) {
            fetch(`${API_BASE_URL}/leads/${id}`, { method: 'DELETE' })
                .then(() => {
                    leads.splice(index, 1);
                    localStorage.setItem('leads', JSON.stringify(leads));
                    loadLeads();
                    loadDashboard();
                    loadPipeline();
                }).catch(() => {
                    leads.splice(index, 1);
                    localStorage.setItem('leads', JSON.stringify(leads));
                    loadLeads();
                    loadDashboard();
                    loadPipeline();
                });
        } else {
            leads.splice(index, 1);
            localStorage.setItem('leads', JSON.stringify(leads));
            loadLeads();
            loadDashboard();
            loadPipeline();
        }
    }
}

function filterLeads() {
    const search = document.getElementById('search-leads').value.toLowerCase();
    const rows = document.querySelectorAll('#leads-table-body tr');
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(search) ? '' : 'none';
    });
}

// =========================
// Checklist de Prospecção
// =========================

async function loadChecklistModelo(tipo) {
    if (checklistModelosCache[tipo]) {
        return checklistModelosCache[tipo];
    }
    const res = await fetch(`${API_BASE_URL}/checklists/modelos?tipo=${encodeURIComponent(tipo)}`);
    if (!res.ok) {
        throw new Error('Não foi possível carregar o checklist.');
    }
    const modelos = await res.json();
    if (!modelos.length) {
        throw new Error('Nenhum checklist configurado para este tipo.');
    }
    checklistModelosCache[tipo] = modelos[0]; // usa o primeiro como padrão
    return modelos[0];
}

async function loadUltimaExecucaoChecklist(referenciaTipo, referenciaId) {
    const url = `${API_BASE_URL}/checklists/execucoes?referenciaTipo=${encodeURIComponent(referenciaTipo)}&referenciaId=${referenciaId}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const execucoes = await res.json();
    if (!Array.isArray(execucoes) || execucoes.length === 0) return null;
    return execucoes[0]; // mais recente vem primeiro
}

async function openProspeccaoChecklist(leadIndex) {
    const lead = leads[leadIndex];
    if (!lead || !lead.id) {
        alert('Salve o lead antes de usar o checklist.');
        return;
    }

    try {
        const [modelo, ultimaExec] = await Promise.all([
            loadChecklistModelo('prospeccao'),
            loadUltimaExecucaoChecklist('lead', lead.id)
        ]);

        const itens = modelo.itens || [];
        const marcados = new Set(ultimaExec ? (ultimaExec.itensMarcados || []) : []);
        const modalBody = document.getElementById('modal-body');

        modalBody.innerHTML = `
            <h2>Checklist de Prospecção</h2>
            <p style="margin-top: 4px; margin-bottom: 16px; color: #555;">Lead: <strong>${lead.empresa || lead.contato || '-'}</strong></p>
            ${ultimaExec ? `<p style="font-size: 12px; color: #777; margin-bottom: 12px;">Última execução em ${formatDate(ultimaExec.criadoEm)}${ultimaExec.responsavel ? ' por ' + ultimaExec.responsavel : ''}</p>` : ''}
            <form id="checklist-prospeccao-form" onsubmit="saveProspeccaoChecklist(event, ${lead.id})">
                <div class="checklist-container">
                    ${itens.map(item => `
                        <label class="checklist-item">
                            <input type="checkbox" name="item" value="${item.id}" ${marcados.has(item.id) ? 'checked' : ''}>
                            <span class="checklist-text">
                                <strong>${item.titulo}</strong>
                                ${item.descricao ? `<br><span class="checklist-desc">${item.descricao}</span>` : ''}
                            </span>
                        </label>
                    `).join('')}
                </div>
                <div class="form-group">
                    <label>Observações</label>
                    <textarea name="observacoes">${ultimaExec && ultimaExec.observacoes ? ultimaExec.observacoes : ''}</textarea>
                </div>
                <div class="form-group">
                    <label>Responsável</label>
                    <input type="text" name="responsavel" value="${ultimaExec && ultimaExec.responsavel ? ultimaExec.responsavel : ''}" placeholder="Nome de quem executou o checklist">
                </div>
                <div class="form-actions">
                    <button type="button" class="btn-secondary" onclick="closeModal()">Fechar</button>
                    <button type="submit" class="btn-primary">Salvar checklist</button>
                </div>
            </form>
        `;

        document.getElementById('modal-overlay').classList.add('active');
    } catch (error) {
        console.error(error);
        alert('Não foi possível carregar o checklist de prospecção.');
    }
}

function saveProspeccaoChecklist(event, leadId) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);

    const itensMarcados = formData.getAll('item');
    const observacoes = formData.get('observacoes') || null;
    const responsavel = formData.get('responsavel') || null;

    loadChecklistModelo('prospeccao')
        .then(modelo => {
            const payload = {
                templateId: modelo.id,
                referenciaTipo: 'lead',
                referenciaId: leadId,
                itensMarcados,
                observacoes,
                responsavel
            };

            return fetch(`${API_BASE_URL}/checklists/execucoes`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
        })
        .then(res => {
            if (!res.ok) throw new Error('Erro ao salvar checklist');
            return res.json();
        })
        .then(() => {
            closeModal();
            alert('Checklist de prospecção salvo com sucesso.');
        })
        .catch(error => {
            console.error(error);
            alert('Não foi possível salvar o checklist.');
        });
}

// Clientes
function loadClientes() {
    const tbody = document.getElementById('clientes-table-body');
    tbody.innerHTML = '';

    clientes.forEach((cliente, index) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${cliente.empresa || '-'}</td>
            <td>${cliente.contato || '-'}</td>
            <td><span class="status-badge status-ativo">Ativo</span></td>
            <td>R$ ${parseFloat(cliente.valorMensal || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
            <td>${formatDate(cliente.dataInicio)}</td>
            <td>${formatDate(cliente.dataTermino)}</td>
            <td>
                <button class="btn-action" onclick="editCliente(${index})">Editar</button>
                <button class="btn-action btn-danger" onclick="deleteCliente(${index})">Excluir</button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function showAddClienteModal() {
    const modalBody = document.getElementById('modal-body');
    modalBody.innerHTML = `
        <h2>Novo Cliente</h2>
        <form id="cliente-form" onsubmit="saveCliente(event)">
            <div class="form-group">
                <label>Empresa *</label>
                <input type="text" name="empresa" required>
            </div>
            <div class="form-group">
                <label>Contato *</label>
                <input type="text" name="contato" required>
            </div>
            <div class="form-group">
                <label>Telefone</label>
                <input type="text" name="telefone">
            </div>
            <div class="form-group">
                <label>E-mail</label>
                <input type="email" name="email">
            </div>
            <div class="form-group">
                <label>Valor Mensal (R$)</label>
                <input type="number" name="valorMensal" step="0.01" required>
            </div>
            <div class="form-group">
                <label>Data de Início</label>
                <input type="date" name="dataInicio" required>
            </div>
            <div class="form-group">
                <label>Data de Término</label>
                <input type="date" name="dataTermino" required>
            </div>
            <div class="form-actions">
                <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                <button type="submit" class="btn-primary">Salvar</button>
            </div>
        </form>
    `;
    document.getElementById('modal-overlay').classList.add('active');
}

function saveCliente(event) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);
    
    const cliente = {
        empresa: formData.get('empresa'),
        contato: formData.get('contato'),
        telefone: formData.get('telefone'),
        email: formData.get('email'),
        valorMensal: parseFloat(formData.get('valorMensal')),
        dataInicio: formData.get('dataInicio'),
        dataTermino: formData.get('dataTermino'),
        dataCadastro: new Date().toISOString()
    };

    fetch(`${API_BASE_URL}/clientes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cliente)
    }).then(res => res.json())
      .then(saved => {
        clientes.push(saved);
        localStorage.setItem('clientes', JSON.stringify(clientes));
        closeModal();
        loadClientes();
        loadDashboard();
      }).catch(() => {
        clientes.push(cliente);
        localStorage.setItem('clientes', JSON.stringify(clientes));
        closeModal();
        loadClientes();
        loadDashboard();
      });
}

function editCliente(index) {
    // Similar to editLead
    alert('Funcionalidade de edição em desenvolvimento');
}

function deleteCliente(index) {
    if (confirm('Tem certeza que deseja excluir este cliente?')) {
        const existing = clientes[index];
        const id = existing && existing.id;
        if (id) {
            fetch(`${API_BASE_URL}/clientes/${id}`, { method: 'DELETE' })
                .then(() => {
                    clientes.splice(index, 1);
                    localStorage.setItem('clientes', JSON.stringify(clientes));
                    loadClientes();
                    loadDashboard();
                }).catch(() => {
                    clientes.splice(index, 1);
                    localStorage.setItem('clientes', JSON.stringify(clientes));
                    loadClientes();
                    loadDashboard();
                });
        } else {
            clientes.splice(index, 1);
            localStorage.setItem('clientes', JSON.stringify(clientes));
            loadClientes();
            loadDashboard();
        }
    }
}

function filterClientes() {
    const search = document.getElementById('search-clientes').value.toLowerCase();
    const rows = document.querySelectorAll('#clientes-table-body tr');
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(search) ? '' : 'none';
    });
}

// Pipeline
function loadPipeline() {
    const stages = {
        'pipeline-prospeccao': leads.filter(l => l.status === 'prospeccao'),
        'pipeline-qualificacao': leads.filter(l => l.status === 'qualificado'),
        'pipeline-apresentacao': leads.filter(l => l.status === 'apresentacao'),
        'pipeline-negociacao': leads.filter(l => l.status === 'negociacao'),
        'pipeline-fechamento': leads.filter(l => l.status === 'fechado')
    };

    Object.keys(stages).forEach(stageId => {
        const container = document.getElementById(stageId);
        container.innerHTML = '';
        
        stages[stageId].forEach((lead, index) => {
            const item = document.createElement('div');
            item.className = 'pipeline-item';
            item.innerHTML = `
                <h4>${lead.empresa || 'Sem nome'}</h4>
                <p>${lead.contato || '-'}</p>
                <p class="value">R$ ${parseFloat(lead.valorEstimado || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</p>
            `;
            container.appendChild(item);
        });
    });
}

// Contratos
function loadContratos() {
    const tbody = document.getElementById('contratos-table-body');
    tbody.innerHTML = '';

    contratos.forEach((contrato, index) => {
        const hoje = new Date();
        const termino = new Date(contrato.dataTermino);
        const diasRestantes = Math.ceil((termino - hoje) / (1000 * 60 * 60 * 24));
        
        let status = 'ativo';
        let statusClass = 'status-ativo';
        if (diasRestantes < 0) {
            status = 'vencido';
            statusClass = 'status-vencido';
        } else if (diasRestantes <= 30) {
            status = 'renovacao';
            statusClass = 'status-renovacao';
        }

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${contrato.cliente || '-'}</td>
            <td>${contrato.pontoMidia || '-'}</td>
            <td>R$ ${parseFloat(contrato.valorMensal || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
            <td>${formatDate(contrato.dataInicio)}</td>
            <td>${formatDate(contrato.dataTermino)}</td>
            <td><span class="status-badge ${statusClass}">${status}</span></td>
            <td>
                <button class="btn-action" onclick="editContrato(${index})">Editar</button>
                <button class="btn-action btn-danger" onclick="deleteContrato(${index})">Excluir</button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function showAddContratoModal() {
    const modalBody = document.getElementById('modal-body');
    modalBody.innerHTML = `
        <h2>Novo Contrato</h2>
        <form id="contrato-form" onsubmit="saveContrato(event)">
            <div class="form-group">
                <label>Cliente *</label>
                <input type="text" name="cliente" required>
            </div>
            <div class="form-group">
                <label>Ponto de Mídia *</label>
                <input type="text" name="pontoMidia" required>
            </div>
            <div class="form-group">
                <label>Valor Mensal (R$)</label>
                <input type="number" name="valorMensal" step="0.01" required>
            </div>
            <div class="form-group">
                <label>Data de Início</label>
                <input type="date" name="dataInicio" required>
            </div>
            <div class="form-group">
                <label>Data de Término</label>
                <input type="date" name="dataTermino" required>
            </div>
            <div class="form-actions">
                <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                <button type="submit" class="btn-primary">Salvar</button>
            </div>
        </form>
    `;
    document.getElementById('modal-overlay').classList.add('active');
}

function saveContrato(event) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);
    
    const contrato = {
        cliente: formData.get('cliente'),
        pontoMidia: formData.get('pontoMidia'),
        valorMensal: parseFloat(formData.get('valorMensal')),
        dataInicio: formData.get('dataInicio'),
        dataTermino: formData.get('dataTermino')
    };

    fetch(`${API_BASE_URL}/contratos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contrato)
    }).then(res => res.json())
      .then(saved => {
        contratos.push(saved);
        localStorage.setItem('contratos', JSON.stringify(contratos));
        closeModal();
        loadContratos();
        loadDashboard();
      }).catch(() => {
        contratos.push(contrato);
        localStorage.setItem('contratos', JSON.stringify(contratos));
        closeModal();
        loadContratos();
        loadDashboard();
      });
}

function editContrato(index) {
    alert('Funcionalidade de edição em desenvolvimento');
}

function deleteContrato(index) {
    if (confirm('Tem certeza que deseja excluir este contrato?')) {
        const existing = contratos[index];
        const id = existing && existing.id;
        if (id) {
            fetch(`${API_BASE_URL}/contratos/${id}`, { method: 'DELETE' })
                .then(() => {
                    contratos.splice(index, 1);
                    localStorage.setItem('contratos', JSON.stringify(contratos));
                    loadContratos();
                    loadDashboard();
                }).catch(() => {
                    contratos.splice(index, 1);
                    localStorage.setItem('contratos', JSON.stringify(contratos));
                    loadContratos();
                    loadDashboard();
                });
        } else {
            contratos.splice(index, 1);
            localStorage.setItem('contratos', JSON.stringify(contratos));
            loadContratos();
            loadDashboard();
        }
    }
}

function filterContratos() {
    const filter = document.getElementById('filter-status').value;
    const rows = document.querySelectorAll('#contratos-table-body tr');
    rows.forEach(row => {
        if (filter === 'all') {
            row.style.display = '';
        } else {
            const status = row.querySelector('.status-badge').textContent.toLowerCase();
            row.style.display = status === filter ? '' : 'none';
        }
    });
}

// Utilitários
function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR');
}

// Documentos
const documents = [
    {
        id: 'manual-operacional',
        title: 'Manual Operacional',
        category: 'guias',
        kind: 'documento',
        description: 'Guia completo integrando todos os processos, metodologias e ferramentas',
        path: 'manual-operacional.html',
        icon: '📘'
    },
    {
        id: 'processos-comerciais',
        title: 'Processos Comerciais',
        category: 'processos',
        kind: 'documento',
        description: 'Processos detalhados de vendas desde prospecção até pós-venda',
        path: 'processos-comerciais.html',
        icon: '📋'
    },
    {
        id: 'metodologias-execucao',
        title: 'Metodologias de Execução',
        category: 'metodologias',
        kind: 'documento',
        description: 'Metodologias práticas para cada etapa do processo comercial',
        path: 'metodologias-execucao.html',
        icon: '🎯'
    },
    {
        id: 'metodos-verificacao',
        title: 'Métodos de Verificação',
        category: 'verificacao',
        kind: 'documento',
        description: 'KPIs, dashboards e métodos de verificação e controle',
        path: 'metodos-verificacao.html',
        icon: '📊'
    },
    {
        id: 'mapeamento-organizacional',
        title: 'Mapeamento Organizacional',
        category: 'organizacional',
        kind: 'documento',
        description: 'Funções, responsabilidades e estrutura organizacional',
        path: 'mapeamento-organizacional.html',
        icon: '👥'
    },
    {
        id: 'estrategias-comerciais',
        title: 'Estratégias Comerciais',
        category: 'estrategias',
        kind: 'documento',
        description: 'Estratégias de aquisição, retenção e segmentação de clientes',
        path: 'estrategias-comerciais.html',
        icon: '🚀'
    },
    {
        id: 'guia-rapido',
        title: 'Guia Rápido de Uso',
        category: 'guias',
        kind: 'documento',
        description: 'Guia prático para começar a usar o sistema rapidamente',
        path: 'guia-rapido.html',
        icon: '⚡'
    },
    {
        id: 'proposta-comercial',
        title: 'Template de Proposta Comercial',
        category: 'templates',
        kind: 'recurso',
        description: 'Template para criação de propostas comerciais',
        path: '../templates/proposta-comercial.md',
        icon: '📄'
    },
    {
        id: 'checklist-prospeccao',
        title: 'Checklist de Prospecção',
        category: 'templates',
        kind: 'recurso',
        description: 'Checklist para uso durante a prospecção de leads',
        path: '../templates/checklist-prospeccao.md',
        icon: '✅'
    },
    {
        id: 'checklist-apresentacao',
        title: 'Checklist de Apresentação',
        category: 'templates',
        kind: 'recurso',
        description: 'Checklist para uso antes e durante apresentações comerciais',
        path: '../templates/checklist-apresentacao.md',
        icon: '✅'
    },
    {
        id: 'checklist-fechamento',
        title: 'Checklist de Fechamento',
        category: 'templates',
        kind: 'recurso',
        description: 'Checklist para uso no fechamento de vendas e onboarding',
        path: '../templates/checklist-fechamento.md',
        icon: '✅'
    }
];

function loadDocuments() {
    const docsGrid = document.getElementById('docs-grid-docs');
    const recursosGrid = document.getElementById('docs-grid-recursos');
    if (!docsGrid || !recursosGrid) return;

    docsGrid.innerHTML = '';
    recursosGrid.innerHTML = '';

    documents.forEach(doc => {
        const card = document.createElement('div');
        card.className = 'doc-card';
        card.setAttribute('data-category', doc.category);
        card.setAttribute('data-title', doc.title.toLowerCase());
        card.setAttribute('data-kind', doc.kind || 'documento');
        
        card.innerHTML = `
            <div class="doc-card-header">
                <div class="doc-icon ${doc.category}">${doc.icon}</div>
                <h3 class="doc-title">${doc.title}</h3>
            </div>
            <span class="doc-category ${doc.category}">${doc.category}</span>
            <p class="doc-description">${doc.description}</p>
            <div class="doc-actions">
                <button class="doc-btn doc-btn-primary" onclick="viewDocument('${doc.id}')">Visualizar</button>
                <button class="doc-btn doc-btn-secondary" onclick="downloadDocument('${doc.path}', '${doc.title}')">Download</button>
            </div>
        `;
        
        if ((doc.kind || 'documento') === 'recurso') {
            recursosGrid.appendChild(card);
        } else {
            docsGrid.appendChild(card);
        }
    });
}

function viewDocument(docId) {
    const doc = documents.find(d => d.id === docId);
    if (!doc) return;

    // Se for um HTML dedicado, sempre abre em nova aba para melhor visualização
    if (doc.path.endsWith('.html')) {
        const link = document.createElement('a');
        link.href = doc.path;
        link.target = '_blank';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
    }

    // Quando aberto direto do disco (file://), o navegador bloqueia fetch().
    // Nesse caso, abrimos o arquivo em uma nova aba/janela para visualização.
    if (window.location.protocol === 'file:') {
        const link = document.createElement('a');
        link.href = doc.path;
        link.target = '_blank';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
    }

    const modalBody = document.getElementById('modal-body');
    modalBody.innerHTML = `
        <div class="doc-viewer">
            <div class="doc-viewer-header">
                <h2>${doc.title}</h2>
                <button class="btn-secondary" onclick="downloadDocument('${doc.path}', '${doc.title}')">Download</button>
            </div>
            <div class="doc-viewer-content" id="doc-content">
                <p>Carregando documento...</p>
            </div>
        </div>
    `;

    document.getElementById('modal-overlay').classList.add('active');

    // Carregar conteúdo do arquivo Markdown (funciona quando servido via http/https)
    fetch(doc.path)
        .then(response => {
            if (!response.ok) {
                throw new Error('Arquivo não encontrado');
            }
            return response.text();
        })
        .then(text => {
            // Converter Markdown básico para HTML
            const html = convertMarkdownToHTML(text);
            document.getElementById('doc-content').innerHTML = html;
        })
        .catch(error => {
            document.getElementById('doc-content').innerHTML = `
                <div style="text-align: center; padding: 40px;">
                    <p style="color: #e74c3c; font-size: 18px; margin-bottom: 20px;">⚠️ Erro ao carregar documento</p>
                    <p style="color: #7f8c8d;">${error.message}</p>
                    <p style="color: #7f8c8d; margin-top: 20px;">Tente fazer o download do arquivo ou abrir diretamente.</p>
                    <button class="btn-primary" onclick="downloadDocument('${doc.path}', '${doc.title}')" style="margin-top: 20px;">
                        Fazer Download
                    </button>
                </div>
            `;
        });
}

function convertMarkdownToHTML(markdown) {
    let html = markdown;

    // Títulos
    html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');

    // Negrito
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

    // Itálico
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');

    // Links
    html = html.replace(/\[([^\]]+)\]\(([^\)]+)\)/g, '<a href="$2" target="_blank">$1</a>');

    // Listas não ordenadas
    html = html.replace(/^\- (.*$)/gim, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');

    // Listas ordenadas
    html = html.replace(/^\d+\. (.*$)/gim, '<li>$1</li>');
    
    // Code blocks
    html = html.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

    // Parágrafos
    html = html.split('\n\n').map(para => {
        if (!para.trim()) return '';
        if (para.startsWith('<')) return para;
        return '<p>' + para + '</p>';
    }).join('');

    return html;
}

function downloadDocument(path, title) {
    // Para arquivos Markdown, baixar como PDF bem formatado
    if (path.endsWith('.md')) {
        // Quando aberto direto do disco (file://), fetch é bloqueado
        if (window.location.protocol === 'file:') {
            alert('Para gerar o PDF, abra o sistema via http (ex.: http://localhost:5500/sistema/index.html).');
            return;
        }

        fetch(path)
            .then(response => {
                if (!response.ok) {
                    throw new Error('Arquivo não encontrado');
                }
                return response.text();
            })
            .then(text => {
                const jspdfGlobal = window.jspdf;
                if (!jspdfGlobal || !jspdfGlobal.jsPDF) {
                    alert('Biblioteca de PDF não carregada. Tente novamente atualizando a página.');
                    return;
                }
                const { jsPDF } = jspdfGlobal;
                const doc = new jsPDF({ unit: 'pt', format: 'a4' });

                const marginLeft = 50;
                const marginTop = 60;
                const maxWidth = doc.internal.pageSize.getWidth() - marginLeft * 2;
                const pageHeight = doc.internal.pageSize.getHeight();

                let cursorY = marginTop;

                const lines = text.split('\n');

                lines.forEach(rawLine => {
                    let line = rawLine.replace(/\r$/, '');

                    if (!line.trim()) {
                        cursorY += 12;
                        return;
                    }

                    let fontSize = 12;
                    let isBold = false;
                    let indent = 0;

                    // Cabeçalhos
                    if (line.startsWith('### ')) {
                        fontSize = 14;
                        isBold = true;
                        line = line.replace(/^###\s+/, '');
                        cursorY += 8;
                    } else if (line.startsWith('## ')) {
                        fontSize = 16;
                        isBold = true;
                        line = line.replace(/^##\s+/, '');
                        cursorY += 12;
                    } else if (line.startsWith('# ')) {
                        fontSize = 18;
                        isBold = true;
                        line = line.replace(/^#\s+/, '');
                        cursorY += 16;
                    }

                    // Listas
                    if (/^[-*]\s+/.test(line)) {
                        indent = 18;
                        line = '• ' + line.replace(/^[-*]\s+/, '');
                    }

                    // Remover marcação simples de negrito/itálico
                    line = line.replace(/\*\*(.*?)\*\*/g, '$1');
                    line = line.replace(/\*(.*?)\*/g, '$1');

                    // Normalizar espaços em excesso para evitar "letras espaçadas"
                    line = line.replace(/\s{2,}/g, ' ');

                    doc.setFontSize(fontSize);
                    doc.setFont('helvetica', isBold ? 'bold' : 'normal');

                    const wrapped = doc.splitTextToSize(line, maxWidth - indent);

                    wrapped.forEach(wLine => {
                        if (cursorY + fontSize + 4 > pageHeight - marginTop) {
                            doc.addPage();
                            cursorY = marginTop;
                        }
                        doc.text(wLine, marginLeft + indent, cursorY);
                        cursorY += fontSize + 4;
                    });
                });

                const safeTitle = (title || 'documento').replace(/[\\/:*?"<>|]+/g, '_');
                doc.save(`${safeTitle}.pdf`);
            })
            .catch(error => {
                console.error(error);
                alert('Erro ao gerar PDF do documento.');
            });
        return;
    }

    // Demais tipos (HTML etc.) seguem como download direto
    const link = document.createElement('a');
    link.href = path;
    link.download = title || '';
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function filterDocuments() {
    const search = document.getElementById('search-docs').value.toLowerCase();
    const category = document.getElementById('filter-category').value;
    const cards = document.querySelectorAll('.doc-card');

    cards.forEach(card => {
        const cardCategory = card.getAttribute('data-category');
        const cardTitle = card.getAttribute('data-title');
        
        const matchCategory = category === 'all' || cardCategory === category;
        const matchSearch = !search || cardTitle.includes(search);
        
        card.style.display = (matchCategory && matchSearch) ? '' : 'none';
    });
}

function closeModal() {
    document.getElementById('modal-overlay').classList.remove('active');
}

// Exportar dados
function exportData() {
    const data = {
        leads,
        clientes,
        contratos,
        vagas,
        candidatos,
        metaMensal,
        exportDate: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sa-comunicacao-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
}

// =========================
// RH / RECRUTAMENTO
// =========================

function generateId(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}

function loadVagas() {
    const tbody = document.getElementById('vagas-table-body');
    if (!tbody) return;

    tbody.innerHTML = '';

    vagas.forEach((vaga, index) => {
        const totalCandidatos = candidatos.filter(c => c.vagaId === vaga.id).length;
        const statusLabel = getStatusVagaLabel(vaga.status);

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${vaga.titulo || '-'}</td>
            <td>${vaga.area || '-'}</td>
            <td>${vaga.localizacao || '-'}</td>
            <td>${vaga.tipoContrato || '-'}</td>
            <td>${vaga.faixaSalarial || '-'}</td>
            <td><span class="status-badge">${statusLabel}</span></td>
            <td>${totalCandidatos}</td>
            <td>
                <button class="btn-action" onclick="showCandidatosVaga('${vaga.id}')">Candidatos</button>
                <button class="btn-action" onclick="editVaga(${index})">Editar</button>
                <button class="btn-action btn-danger" onclick="deleteVaga(${index})">Excluir</button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function getStatusVagaLabel(status) {
    switch (status) {
        case 'aberta': return 'Aberta';
        case 'em_andamento': return 'Em andamento';
        case 'pausada': return 'Pausada';
        case 'fechada': return 'Fechada';
        default: return status || '-';
    }
}

function showAddVagaModal() {
    const modalBody = document.getElementById('modal-body');
    modalBody.innerHTML = `
        <h2>Nova Vaga</h2>
        <form id="vaga-form" onsubmit="saveVaga(event)">
            <div class="form-group">
                <label>Título da Vaga *</label>
                <input type="text" name="titulo" required>
            </div>
            <div class="form-group">
                <label>Área</label>
                <input type="text" name="area" placeholder="Comercial, Atendimento, etc.">
            </div>
            <div class="form-group">
                <label>Localização</label>
                <input type="text" name="localizacao" placeholder="Presencial, Híbrido, Remoto, Cidade/UF">
            </div>
            <div class="form-group">
                <label>Tipo de Contrato</label>
                <input type="text" name="tipoContrato" placeholder="CLT, PJ, Estágio, Freelancer">
            </div>
            <div class="form-group">
                <label>Faixa Salarial</label>
                <input type="text" name="faixaSalarial" placeholder="Ex.: R$ 2.500 a R$ 3.500 + variável">
            </div>
            <div class="form-group">
                <label>Status da Vaga</label>
                <select name="status">
                    <option value="aberta" selected>Aberta</option>
                    <option value="em_andamento">Em andamento</option>
                    <option value="pausada">Pausada</option>
                    <option value="fechada">Fechada</option>
                </select>
            </div>
            <div class="form-group">
                <label>Descrição / Missão da Vaga</label>
                <textarea name="descricao" placeholder="Resuma missão, responsabilidades e requisitos principais"></textarea>
            </div>
            <div class="form-actions">
                <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                <button type="submit" class="btn-primary">Salvar</button>
            </div>
        </form>
    `;
    document.getElementById('modal-overlay').classList.add('active');
}

function saveVaga(event) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);

    const vaga = {
        id: generateId('vaga'),
        titulo: formData.get('titulo'),
        area: formData.get('area'),
        localizacao: formData.get('localizacao'),
        tipoContrato: formData.get('tipoContrato'),
        faixaSalarial: formData.get('faixaSalarial'),
        status: formData.get('status') || 'aberta',
        descricao: formData.get('descricao'),
        criadaEm: new Date().toISOString()
    };

    fetch(`${API_BASE_URL}/vagas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vaga)
    }).then(res => res.json())
      .then(saved => {
        vagas.push(saved);
        localStorage.setItem('vagas', JSON.stringify(vagas));
        closeModal();
        loadVagas();
      }).catch(() => {
        vagas.push(vaga);
        localStorage.setItem('vagas', JSON.stringify(vagas));
        closeModal();
        loadVagas();
      });
}

function editVaga(index) {
    const vaga = vagas[index];
    if (!vaga) return;

    const modalBody = document.getElementById('modal-body');
    modalBody.innerHTML = `
        <h2>Editar Vaga</h2>
        <form id="vaga-form" onsubmit="updateVaga(event, ${index})">
            <div class="form-group">
                <label>Título da Vaga *</label>
                <input type="text" name="titulo" value="${vaga.titulo || ''}" required>
            </div>
            <div class="form-group">
                <label>Área</label>
                <input type="text" name="area" value="${vaga.area || ''}">
            </div>
            <div class="form-group">
                <label>Localização</label>
                <input type="text" name="localizacao" value="${vaga.localizacao || ''}">
            </div>
            <div class="form-group">
                <label>Tipo de Contrato</label>
                <input type="text" name="tipoContrato" value="${vaga.tipoContrato || ''}">
            </div>
            <div class="form-group">
                <label>Faixa Salarial</label>
                <input type="text" name="faixaSalarial" value="${vaga.faixaSalarial || ''}">
            </div>
            <div class="form-group">
                <label>Status da Vaga</label>
                <select name="status">
                    <option value="aberta" ${vaga.status === 'aberta' ? 'selected' : ''}>Aberta</option>
                    <option value="em_andamento" ${vaga.status === 'em_andamento' ? 'selected' : ''}>Em andamento</option>
                    <option value="pausada" ${vaga.status === 'pausada' ? 'selected' : ''}>Pausada</option>
                    <option value="fechada" ${vaga.status === 'fechada' ? 'selected' : ''}>Fechada</option>
                </select>
            </div>
            <div class="form-group">
                <label>Descrição / Missão da Vaga</label>
                <textarea name="descricao">${vaga.descricao || ''}</textarea>
            </div>
            <div class="form-actions">
                <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                <button type="submit" class="btn-primary">Atualizar</button>
            </div>
        </form>
    `;
    document.getElementById('modal-overlay').classList.add('active');
}

function updateVaga(event, index) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);

    const existing = vagas[index];
    const updated = {
        ...existing,
        titulo: formData.get('titulo'),
        area: formData.get('area'),
        localizacao: formData.get('localizacao'),
        tipoContrato: formData.get('tipoContrato'),
        faixaSalarial: formData.get('faixaSalarial'),
        status: formData.get('status') || 'aberta',
        descricao: formData.get('descricao')
    };

    const id = existing.id;
    if (id) {
        fetch(`${API_BASE_URL}/vagas/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updated)
        }).then(res => res.json())
          .then(saved => {
            vagas[index] = saved;
            localStorage.setItem('vagas', JSON.stringify(vagas));
            closeModal();
            loadVagas();
          }).catch(() => {
            vagas[index] = updated;
            localStorage.setItem('vagas', JSON.stringify(vagas));
            closeModal();
            loadVagas();
          });
    } else {
        vagas[index] = updated;
        localStorage.setItem('vagas', JSON.stringify(vagas));
        closeModal();
        loadVagas();
    }
}

function deleteVaga(index) {
    if (!confirm('Tem certeza que deseja excluir esta vaga? Os candidatos associados permanecerão salvos.')) {
        return;
    }
    const vaga = vagas[index];
    const id = vaga && vaga.id;
    const removeLocal = () => {
        vagas.splice(index, 1);
        localStorage.setItem('vagas', JSON.stringify(vagas));
        candidatos = candidatos.map(c => c.vagaId === vaga.id ? { ...c, vagaId: null } : c);
        localStorage.setItem('candidatos', JSON.stringify(candidatos));
        loadVagas();
    };

    if (id) {
        fetch(`${API_BASE_URL}/vagas/${id}`, { method: 'DELETE' })
            .then(() => removeLocal())
            .catch(() => removeLocal());
    } else {
        removeLocal();
    }
}

function filterVagas() {
    const searchInput = document.getElementById('search-vagas');
    const statusSelect = document.getElementById('filter-status-vaga');
    const search = (searchInput ? searchInput.value : '').toLowerCase();
    const status = statusSelect ? statusSelect.value : 'all';
    const rows = document.querySelectorAll('#vagas-table-body tr');

    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        const statusBadge = row.querySelector('.status-badge');
        const rowStatus = statusBadge ? statusBadge.textContent.toLowerCase() : '';

        const matchSearch = !search || text.includes(search);
        const matchStatus = status === 'all' || rowStatus.includes(status.replace('_', ' '));

        row.style.display = (matchSearch && matchStatus) ? '' : 'none';
    });
}

function showCandidatosVaga(vagaId) {
    const vaga = vagas.find(v => v.id === vagaId);
    if (!vaga) return;

    const candidatosDaVaga = candidatos.filter(c => c.vagaId === vagaId);

    const modalBody = document.getElementById('modal-body');
    modalBody.innerHTML = `
        <div class="rh-vaga-detalhe">
            <h2>Candidatos - ${vaga.titulo}</h2>
            <p><strong>Status da vaga:</strong> ${getStatusVagaLabel(vaga.status)}</p>
            <div class="toolbar">
                <button class="btn-primary" onclick="showAddCandidatoModal('${vaga.id}')">+ Novo Candidato</button>
            </div>
            <div class="rh-kanban">
                ${renderKanbanCandidatos(candidatosDaVaga)}
            </div>
        </div>
    `;
    document.getElementById('modal-overlay').classList.add('active');
}

function renderKanbanCandidatos(candidatosDaVaga) {
    const etapas = [
        { id: 'triagem', label: 'Triagem' },
        { id: 'teste', label: 'Teste prático' },
        { id: 'entrevista', label: 'Entrevista' },
        { id: 'proposta', label: 'Proposta' },
        { id: 'aprovado', label: 'Aprovado' },
        { id: 'reprovado', label: 'Reprovado' }
    ];

    return etapas.map(etapa => {
        const cards = candidatosDaVaga
            .filter(c => (c.etapa || 'triagem') === etapa.id)
            .map(c => `
                <div class="rh-card-candidato">
                    <h4>${c.nome || 'Sem nome'}</h4>
                    <p>${c.email || ''}</p>
                    <p>${c.telefone || ''}</p>
                    <p class="origem">${c.origem || ''}</p>
                    <div class="rh-card-actions">
                        <select onchange="changeEtapaCandidato('${c.id}', this.value)">
                            ${etapas.map(e => `
                                <option value="${e.id}" ${e.id === (c.etapa || 'triagem') ? 'selected' : ''}>${e.label}</option>
                            `).join('')}
                        </select>
                    </div>
                </div>
            `).join('');

        return `
            <div class="rh-coluna-etapa">
                <h3>${etapa.label}</h3>
                <div class="rh-coluna-conteudo">
                    ${cards || '<p class="rh-vazio">Sem candidatos nesta etapa</p>'}
                </div>
            </div>
        `;
    }).join('');
}

function showAddCandidatoModal(vagaId) {
    const modalBody = document.getElementById('modal-body');
    modalBody.innerHTML = `
        <h2>Novo Candidato</h2>
        <form id="candidato-form" onsubmit="saveCandidato(event, '${vagaId}')">
            <div class="form-group">
                <label>Nome *</label>
                <input type="text" name="nome" required>
            </div>
            <div class="form-group">
                <label>E-mail</label>
                <input type="email" name="email">
            </div>
            <div class="form-group">
                <label>Telefone</label>
                <input type="text" name="telefone">
            </div>
            <div class="form-group">
                <label>Origem</label>
                <select name="origem">
                    <option value="">Selecione</option>
                    <option value="site">Site</option>
                    <option value="linkedin">LinkedIn</option>
                    <option value="indicacao">Indicação</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="outros">Outros</option>
                </select>
            </div>
            <div class="form-group">
                <label>Etapa inicial</label>
                <select name="etapa">
                    <option value="triagem" selected>Triagem</option>
                    <option value="teste">Teste prático</option>
                    <option value="entrevista">Entrevista</option>
                    <option value="proposta">Proposta</option>
                    <option value="aprovado">Aprovado</option>
                    <option value="reprovado">Reprovado</option>
                </select>
            </div>
            <div class="form-group">
                <label>Observações</label>
                <textarea name="observacoes" placeholder="Resumo da avaliação, pontos fortes, pontos de atenção"></textarea>
            </div>
            <div class="form-actions">
                <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                <button type="submit" class="btn-primary">Salvar</button>
            </div>
        </form>
    `;
    document.getElementById('modal-overlay').classList.add('active');
}

function saveCandidato(event, vagaId) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);

    const etapa = formData.get('etapa') || 'triagem';
    const agora = new Date().toISOString();

    const candidato = {
        id: generateId('cand'),
        vagaId,
        nome: formData.get('nome'),
        email: formData.get('email'),
        telefone: formData.get('telefone'),
        origem: formData.get('origem'),
        etapa,
        observacoes: formData.get('observacoes'),
        criadoEm: agora,
        historico: [
            {
                etapa,
                data: agora
            }
        ]
    };

    fetch(`${API_BASE_URL}/candidatos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(candidato)
    }).then(res => res.json())
      .then(saved => {
        candidatos.push(saved);
        localStorage.setItem('candidatos', JSON.stringify(candidatos));
        closeModal();
        setTimeout(() => showCandidatosVaga(vagaId), 0);
      }).catch(() => {
        candidatos.push(candidato);
        localStorage.setItem('candidatos', JSON.stringify(candidatos));
        closeModal();
        setTimeout(() => showCandidatosVaga(vagaId), 0);
      });
}

function changeEtapaCandidato(candidatoId, novaEtapa) {
    const idx = candidatos.findIndex(c => c.id === candidatoId);
    if (idx === -1) return;

    const agora = new Date().toISOString();
    const historicoAnterior = Array.isArray(candidatos[idx].historico) ? candidatos[idx].historico : [];

    const atualizado = {
        ...candidatos[idx],
        etapa: novaEtapa,
        historico: [
            ...historicoAnterior,
            {
                etapa: novaEtapa,
                data: agora
            }
        ]
    };

    fetch(`${API_BASE_URL}/candidatos/${candidatoId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(atualizado)
    }).then(res => res.json())
      .then(saved => {
        candidatos[idx] = saved;
        localStorage.setItem('candidatos', JSON.stringify(candidatos));
        if (saved.vagaId) {
            showCandidatosVaga(saved.vagaId);
        }
      }).catch(() => {
        candidatos[idx] = atualizado;
        localStorage.setItem('candidatos', JSON.stringify(candidatos));
        if (atualizado.vagaId) {
            showCandidatosVaga(atualizado.vagaId);
        }
      });
}
