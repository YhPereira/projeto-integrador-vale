import { useEffect, useMemo, useState } from "react";
import "../../backend/static/style.css";

const NAV_ITEMS = [
  ["busca", "⌕", "Busca rápida"],
  ["mapa", "⌖", "Mapa do armazém"],
  ["mov", "↔", "Movimentações"],
  ["retirada", "✓", "Retirada de material"],
  ["status", "◉", "Regras do estoque"],
  ["equipe", "♧", "Sobre a equipe"],
  ["suporte", "ⓘ", "Suporte"],
];

const ACTION_LABELS = {
  withdraw: "Retirar material",
  return: "Registrar devolução",
  maintenance: "Enviar à manutenção",
  maintenance_return: "Retorno da manutenção",
  lost: "Marcar item como perdido",
  found: "Registrar item localizado",
};

const STATUS_CARDS = [
  ["Disponível", "✓", "O item está no estoque e pode ser retirado por um colaborador autorizado.", "Pode retirar"],
  ["Em Uso", "♙", "O item foi retirado. Registre a matrícula do responsável e a data da retirada.", "Com colaborador"],
  ["Em Manutenção", "⚒", "O item está em inspeção, reparo ou manutenção preventiva e não pode ser retirado.", "Indisponível"],
  ["Perdido", "!", "O item não foi localizado. Bloqueie novas retiradas e registre uma investigação.", "Investigar"],
];

const TEAM = [
  ["DL", "Davi Locatel", "8821"],
  ["YH", "Yuri Honorato", "8822"],
  ["AB", "Anne Beatriz", "8823"],
  ["WV", "Wemilly Vitoria", "8824"],
  ["BW", "Bruna Weerds", "8826"],
];

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Erro HTTP: ${response.status}`);
  }
  return data;
}

function statusClass(item) {
  return item?.status && item.status !== "Disponível" ? "warn" : "";
}

function employeeMatricula(value, employees) {
  const input = String(value || "").trim();
  const match = input.match(/^(\d+)/);
  if (match) {
    const employee = employees.find((entry) => String(entry.matricula) === match[1]);
    if (employee) return String(employee.matricula);
  }
  const normalized = input.toLocaleLowerCase();
  const employee = employees.find((entry) => entry.nome.trim().toLocaleLowerCase() === normalized);
  if (employee) return String(employee.matricula);
  return /^\d+$/.test(input) ? input : "";
}

function ActionButtons({ item, onAction, onLocate }) {
  const actions = {
    "Disponível": [
      ["withdraw", "↗ Retirar", "btn-primary-act"],
      ["maintenance", "⚒ Manutenção", "btn-maint-act"],
      ["lost", "! Marcar perdido", "btn-lost-act"],
    ],
    "Em Uso": [
      ["return", "↙ Registrar devolução", "btn-return-act"],
      ["lost", "! Marcar perdido", "btn-lost-act"],
    ],
    "Em Manutenção": [["maintenance_return", "✓ Retorno da manutenção", "btn-return-act"]],
    Perdido: [["found", "✓ Item localizado", "btn-return-act"]],
  }[item.status] || [];

  return (
    <div className="action-list">
      {onLocate && (
        <button className="action-btn btn-locate-act" onClick={() => onLocate(item)}>
          ⌖ Ver localização
        </button>
      )}
      {actions.map(([action, label, className]) => (
        <button
          className={`action-btn ${className}`}
          key={action}
          onClick={() => onAction(item, action)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function App() {
  const [page, setPage] = useState("busca");
  const [items, setItems] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [results, setResults] = useState([]);
  const [movements, setMovements] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [sector, setSector] = useState("");
  const [status, setStatus] = useState("");
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [movementFilter, setMovementFilter] = useState("open");
  const [selectedItem, setSelectedItem] = useState("");
  const [withdrawEmployee, setWithdrawEmployee] = useState("");
  const [actionModal, setActionModal] = useState(null);
  const [modalEmployee, setModalEmployee] = useState("");
  const [modalNote, setModalNote] = useState("");
  const [modalError, setModalError] = useState("");
  const [warehouseModal, setWarehouseModal] = useState("");
  const [selectedShelf, setSelectedShelf] = useState("");

  const availableItems = useMemo(
    () => items.filter((item) => item.status === "Disponível"),
    [items],
  );
  const withdrawItem = availableItems.find((item) => item.code === selectedItem);
  const activeEmployee = employees.find(
    (employee) => String(employee.matricula) === employeeMatricula(withdrawEmployee, employees),
  );

  async function loadItems() {
    const allItems = await api("/api/items");
    setItems(allItems);
    setResults(allItems);
    if (!selectedItem && allItems.some((item) => item.status === "Disponível")) {
      setSelectedItem(allItems.find((item) => item.status === "Disponível").code);
    }
  }

  async function refreshAll() {
    await loadItems();
    if (page === "mov") await loadMovements();
    if (page === "status") await loadStatuses();
  }

  async function search() {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (category) params.set("category", category);
    if (sector) params.set("sector", sector);
    if (status) params.set("status", status);
    try {
      const found = await api(`/api/items?${params.toString()}`);
      setResults(found);
      setNotice({
        text: found.length
          ? `${found.length} material(is) encontrado(s).`
          : "Nenhum material encontrado com esses filtros.",
      });
    } catch (error) {
      setNotice({ text: error.message, error: true });
    }
  }

  async function loadMovements() {
    const [history, allItems] = await Promise.all([
      api("/api/movements"),
      api("/api/items"),
    ]);
    setMovements(history);
    setItems(allItems);
  }

  async function loadStatuses() {
    setStatuses(await api("/api/statuses"));
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      api("/api/items"),
      api("/api/warehouses"),
      api("/api/employees"),
    ])
      .then(([allItems, allWarehouses, allEmployees]) => {
        if (!active) return;
        setItems(allItems);
        setResults(allItems);
        setWarehouses(allWarehouses);
        setEmployees(allEmployees);
        const firstAvailable = allItems.find((item) => item.status === "Disponível");
        if (firstAvailable) setSelectedItem(firstAvailable.code);
      })
      .catch((error) => {
        if (active) setNotice({ text: `Não foi possível carregar os dados: ${error.message}`, error: true });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (page === "mov") loadMovements().catch((error) => setNotice({ text: error.message, error: true }));
    if (page === "status") loadStatuses().catch((error) => setNotice({ text: error.message, error: true }));
  }, [page]);

  function navigate(nextPage) {
    setPage(nextPage);
    setNotice(null);
  }

  function openAction(item, action, defaultEmployee = "") {
    setActionModal({ item, action });
    setModalEmployee(defaultEmployee);
    setModalNote("");
    setModalError("");
  }

  async function submitAction(event) {
    event.preventDefault();
    const matricula = employeeMatricula(modalEmployee, employees);
    if (!matricula) {
      setModalError("Informe uma matrícula válida ou selecione um colaborador.");
      return;
    }
    setBusy(true);
    try {
      const { item, action } = actionModal;
      const response = await api(`/api/items/${encodeURIComponent(item.code)}/action`, {
        method: "POST",
        body: JSON.stringify({ action, matricula, observacao: modalNote.trim() }),
      });
      setActionModal(null);
      setNotice({ text: `${response.message} ${response.item.name}: ${response.item.status}.` });
      await refreshAll();
    } catch (error) {
      setModalError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmWithdrawal(event) {
    event.preventDefault();
    const matricula = employeeMatricula(withdrawEmployee, employees);
    if (!withdrawItem || !matricula) {
      setNotice({ text: "Selecione um material disponível e informe uma matrícula válida.", error: true });
      return;
    }
    setBusy(true);
    try {
      const response = await api(`/api/items/${encodeURIComponent(withdrawItem.code)}/action`, {
        method: "POST",
        body: JSON.stringify({ action: "withdraw", matricula }),
      });
      setNotice({ text: `Retirada confirmada! ${response.item.name} agora está “${response.item.status}”.` });
      setWithdrawEmployee("");
      await refreshAll();
    } catch (error) {
      setNotice({ text: error.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  function locate(item) {
    setWarehouseModal(item.galpao || item.sector);
    setSelectedShelf(item.prateleira || "");
    setPage("mapa");
  }

  function openWarehouse(name) {
    setWarehouseModal(name);
    setSelectedShelf("");
  }

  const warehouseItems = items.filter((item) => item.sector === warehouseModal);
  const shelfItems = warehouseItems.filter((item) => item.prateleira === selectedShelf);

  const groupedMovements = useMemo(() => {
    const groups = new Map();
    movements.forEach((move) => {
      const match = move.item.match(/\(([^)]+)\)$/);
      const code = match ? match[1] : move.item;
      if (!groups.has(code)) groups.set(code, { code, itemLabel: move.item, events: [] });
      groups.get(code).events.push(move);
    });
    return Array.from(groups.values()).map((group) => ({
      ...group,
      item: items.find((item) => item.code === group.code),
      latest: group.events[0],
    })).filter((group) => movementFilter === "all" || (group.item && group.item.status !== "Disponível"));
  }, [items, movements, movementFilter]);

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="logo"><i className="logo-mark" /><span>VALE</span></div>
        <nav className="nav" aria-label="Navegação principal">
          {NAV_ITEMS.map(([id, icon, label]) => (
            <button className={page === id ? "active" : ""} key={id} onClick={() => navigate(id)}>
              <span className="ico">{icon}</span><span className="nav-label">{label}</span>
            </button>
          ))}
        </nav>
        <div className="side-foot">Vale Localiza<br />Controle inteligente de materiais</div>
      </aside>

      <main>
        <header className="topbar">
          <div className="challenge"><span className="target">◎</span> Desafio 07 + Vale</div>
          <div className="online"><span className="dot" /> Sistema operacional</div>
        </header>
        <div className="content">
          {notice && <div className={`notice ${notice.error ? "notice-error" : ""}`} role="status">{notice.text}</div>}

          {page === "busca" && (
            <section>
              <h1>Encontre um material rapidamente</h1>
              <form className="panel" onSubmit={(event) => { event.preventDefault(); search(); }}>
                <label htmlFor="q">Digite o nome ou código do patrimônio</label>
                <div className="searchrow">
                  <div className="searchbox"><span className="searchicon">⌕</span>
                    <input id="q" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ex.: rolamento, ferramenta 2048..." />
                  </div>
                  <button className="primary" type="submit">Buscar</button>
                </div>
              </form>
              <div className="filters">
                <select aria-label="Filtrar por categoria" value={category} onChange={(event) => setCategory(event.target.value)}>
                  <option value="">▱ Categoria: todas</option>
                  {["Ferramentas", "Peças", "Equipamentos", "EPIs", "Elétrica", "Hidráulica", "Outros"].map((value) => <option key={value}>{value}</option>)}
                </select>
                <select aria-label="Filtrar por setor" value={sector} onChange={(event) => setSector(event.target.value)}>
                  <option value="">⚑ Setor: todos</option>
                  {warehouses.map((value) => <option key={value}>{value}</option>)}
                </select>
                <select aria-label="Filtrar por status" value={status} onChange={(event) => setStatus(event.target.value)}>
                  <option value="">◉ Status: todos</option>
                  {["Disponível", "Em Uso", "Em Manutenção", "Perdido"].map((value) => <option key={value}>{value}</option>)}
                </select>
              </div>
              {!results.length ? (
                <div className="empty">
                  <div className="map-art"><span className="pin">●</span></div>
                  <div className="empty-text">Pesquise um material para visualizar sua localização no armazém
                    <div className="subtle">Dica: tente buscar por “FER-992” ou “chave dinamométrica”.</div>
                  </div>
                </div>
              ) : (
                <div className="results">
                  {results.map((item) => (
                    <article className="result" key={item.code}>
                      <div>
                        <div className="item-name">{item.name}</div>
                        <div className="item-meta">{item.code} · {item.cat} · {item.sector}</div>
                        <div className="item-meta">Local: {item.loc}</div>
                        {item.employee && <div className="item-meta">Responsável: {item.employeeName} ({item.employee})</div>}
                      </div>
                      <div className="result-actions">
                        <span className={`pill ${statusClass(item)}`}>{item.status}</span>
                        <ActionButtons item={item} onAction={openAction} onLocate={locate} />
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {page === "mapa" && (
            <section>
              <div className="section-head"><div><h2>Mapa do armazém</h2><p>Consulte a localização física dos materiais nos galpões cadastrados.</p></div>
                <button className="smallbtn" onClick={() => navigate("busca")}>Buscar material</button></div>
              <div className="statgrid">
                <div className="stat"><b>{warehouses.length}</b><span>Galpões cadastrados</span></div>
                <div className="stat"><b>12</b><span>Prateleiras exibidas por galpão</span></div>
                <div className="stat"><b>Ao vivo</b><span>Visualização demonstrativa</span></div>
              </div>
              <div className="warehouse-list">
                {warehouses.map((name) => {
                  const count = items.filter((item) => item.sector === name).length;
                  return <div className="panel warehouse-card" key={name}>
                    <div><h3>📍 {name}</h3><p className="subtle">{count} item(ns) cadastrados neste galpão.</p></div>
                    <button className="primary" onClick={() => openWarehouse(name)}>Ver Prateleiras</button>
                  </div>;
                })}
              </div>
              {warehouseModal && <div className="modal-overlay" onClick={() => setWarehouseModal("")}>
                <div className="action-modal warehouse-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
                  <div className="action-modal-head"><h3>📦 {warehouseModal} — Selecione uma prateleira</h3>
                    <button className="smallbtn" onClick={() => setWarehouseModal("")}>✕</button></div>
                  <div className="shelf-grid">
                    {Array.from({ length: 12 }, (_, index) => {
                      const shelf = `Prateleira ${String(index + 1).padStart(2, "0")}`;
                      const occupied = warehouseItems.some((item) => item.prateleira === shelf);
                      return <button className="shelf-popup-btn" key={shelf} onClick={() => setSelectedShelf(shelf)}>
                        <strong>▤ {shelf}</strong><span>{occupied ? "● Com material" : "Vazia"}</span>
                      </button>;
                    })}
                  </div>
                  {selectedShelf && <div className="shelf-results">
                    <h4>Itens na {selectedShelf}:</h4>
                    {shelfItems.length ? shelfItems.map((item) => <div className="shelf-item" key={item.code}>
                      <strong>{item.name} ({item.code})</strong><span>Caixa: {item.caixa} · {item.cat}</span>
                    </div>) : <p>Nenhum material cadastrado nesta prateleira.</p>}
                  </div>}
                </div>
              </div>}
            </section>
          )}

          {page === "mov" && (
            <section>
              <div className="section-head"><div><h2>Movimentações</h2><p>Acompanhamento agrupado por material com atalho rápido para devolução.</p></div>
                <button className="smallbtn" onClick={() => navigate("retirada")}>＋ Nova movimentação</button></div>
              <div className="mov-filter-bar">
                <button className={`action-btn ${movementFilter === "open" ? "btn-primary-act" : ""}`} onClick={() => setMovementFilter("open")}>◉ Em Aberto</button>
                <button className={`action-btn ${movementFilter === "all" ? "btn-primary-act" : ""}`} onClick={() => setMovementFilter("all")}>☰ Todos os Registros</button>
              </div>
              <div className="panel table-wrap"><table className="table">
                <thead><tr><th>Material</th><th>Último Status / Local</th><th>Histórico Agrupado</th><th>Ação Rápida</th></tr></thead>
                <tbody>
                  {groupedMovements.length ? groupedMovements.map((group) => <tr key={group.code}>
                    <td><strong>{group.itemLabel}</strong><div className="item-meta">{group.latest.location}</div></td>
                    <td><span className={`pill ${statusClass(group.item)}`}>{group.item?.status || group.latest.type}</span>
                      <div className="item-meta">Último registro: {group.latest.employee} ({group.latest.date})</div></td>
                    <td><details className="timeline-details" open={group.item?.status !== "Disponível"}>
                      <summary>{group.events.length} registro(s) no histórico</summary><ul className="timeline-list">
                        {group.events.map((event, index) => <li key={`${event.date}-${index}`}><span><strong>{event.type}</strong> — {event.employee}{event.note && ` (${event.note})`}</span><span className="timeline-date">{event.date}</span></li>)}
                      </ul>
                    </details></td>
                    <td>{group.item ? <ActionButtons item={group.item} onAction={(item, action) => openAction(item, action, item.employee)} /> : "Concluído"}</td>
                  </tr>) : <tr><td colSpan="4">Nenhuma movimentação em aberto.</td></tr>}
                </tbody>
              </table></div>
            </section>
          )}

          {page === "retirada" && (
            <section>
              <div className="section-head"><div><h2>Retirada de material</h2><p>Confirme a retirada identificando o colaborador pela matrícula.</p></div><span className="pill">Controle de saída</span></div>
              <form onSubmit={confirmWithdrawal}>
                <div className="panel"><h3>1. Identifique o material</h3><label htmlFor="withdrawItem">Material a retirar</label>
                  <select className="wide-select" id="withdrawItem" value={selectedItem} onChange={(event) => setSelectedItem(event.target.value)}>
                    <option value="">Selecione um material disponível</option>
                    {availableItems.map((item) => <option key={item.code} value={item.code}>{item.code} — {item.name}</option>)}
                  </select>
                  {withdrawItem && <div className="item-meta">{withdrawItem.code} · {withdrawItem.cat} · {withdrawItem.sector} · Status: {withdrawItem.status}</div>}
                </div>
                <div className="panel"><h3>2. Matrícula do colaborador</h3><label htmlFor="employeeId">Digite ou selecione a matrícula</label>
                  <div className="searchrow"><div className="searchbox"><span className="searchicon">♙</span>
                    <input id="employeeId" list="employees-list" value={withdrawEmployee} onChange={(event) => setWithdrawEmployee(event.target.value)} placeholder="Ex.: 8820 ou digite o nome..." />
                    <datalist id="employees-list">{employees.map((employee) => <option key={employee.matricula} value={employee.matricula} label={employee.nome} />)}</datalist>
                  </div><button className="primary" disabled={busy || !withdrawItem} type="submit">Confirmar retirada</button></div>
                  {activeEmployee && <div className="item-meta employee-preview">✓ Colaborador ativo: {activeEmployee.nome} (Matrícula {activeEmployee.matricula})</div>}
                  <p className="subtle">A confirmação muda o status do material para “Em Uso” e registra a movimentação.</p>
                </div>
                <div className="panel"><h3>Resumo da retirada</h3>{withdrawItem
                  ? <div>{withdrawItem.name} — {withdrawItem.loc}. Status: {withdrawItem.status}.</div>
                  : <div className="subtle">Não há materiais disponíveis para retirada.</div>}</div>
              </form>
            </section>
          )}

          {page === "status" && (
            <section>
              <div className="section-head"><div><h2>Status dos itens no estoque</h2><p>Regras para manter a situação dos materiais clara e atualizada.</p></div></div>
              <div className="status-list">
                {STATUS_CARDS.map(([label, icon, description, tag]) => {
                  const total = statuses.find((entry) => entry.label === label)?.total;
                  return <div className="panel status-card" key={label}>
                    <div className="status-symbol">{icon}</div><div><h3>{label}</h3><p>{description}</p></div>
                    <span className="pill">{total === undefined ? tag : `${total} item(ns)`}</span>
                  </div>;
                })}
              </div>
              <div className="notice">A retirada muda “Disponível” para “Em Uso”. Registre devoluções e ocorrências para manter o histórico correto.</div>
            </section>
          )}

          {page === "equipe" && (
            <section>
              <div className="section-head"><div><h2>Sobre a equipe</h2><p>Projeto de localização e controle de materiais em galpões.</p></div></div>
              <div className="panel"><h3>Vale Localiza</h3>
                <p>Uma solução para reduzir o tempo gasto procurando ferramentas, peças e insumos, facilitando a consulta da localização e do status de cada item.</p>
                <p><b>Objetivo:</b> tornar a localização dos materiais mais rápida, clara e organizada.</p>
                <div className="notice">Os dados são mantidos no banco configurado para o ambiente, não no navegador.</div></div>
              <div className="panel"><h3>Integrantes da Equipe</h3><div className="team-grid">
                {TEAM.map(([initials, name, id]) => <div className="member-card" key={id}>
                  <div className="member-avatar">{initials}</div><div><div className="item-name">{name}</div><div className="item-meta">Desenvolvedora · Matrícula: {id}</div></div>
                </div>)}
              </div></div>
            </section>
          )}

          {page === "suporte" && (
            <section>
              <div className="section-head"><div><h2>Manual do Usuário</h2><p>Guia rápido do Vale Localiza.</p></div></div>
              <div className="panel"><h3>Consultar materiais</h3><p>Na Busca rápida, procure por código, nome ou localização. Use os filtros para refinar a lista e o botão “Ver localização” para abrir o mapa do galpão.</p></div>
              <div className="panel"><h3>Retirar ou devolver</h3><p>Informe uma matrícula cadastrada e ativa. As operações de retirada, devolução e manutenção são registradas no histórico do material.</p></div>
              <div className="panel"><h3>Movimentações</h3><p>Consulte os itens em aberto ou todo o histórico. Use a ação rápida para registrar a próxima movimentação permitida.</p></div>
            </section>
          )}
        </div>
      </main>

      {actionModal && <div className="modal-overlay" onClick={() => setActionModal(null)}>
        <form className="action-modal" role="dialog" aria-modal="true" onSubmit={submitAction} onClick={(event) => event.stopPropagation()}>
          <div className="action-modal-head"><h3>{ACTION_LABELS[actionModal.action]}</h3>
            <button type="button" className="smallbtn" onClick={() => setActionModal(null)}>✕</button></div>
          <p className="action-modal-item">Material: <strong>{actionModal.item.name}</strong> ({actionModal.item.code})</p>
          <div className="field"><label htmlFor="modalEmployee">Matrícula do colaborador</label>
            <input id="modalEmployee" list="employees-list" value={modalEmployee} onChange={(event) => setModalEmployee(event.target.value)} required />
            <datalist id="employees-list">{employees.map((employee) => <option key={employee.matricula} value={employee.matricula} label={employee.nome} />)}</datalist>
          </div>
          <div className="field"><label htmlFor="modalNote">Observação (opcional)</label>
            <input id="modalNote" value={modalNote} onChange={(event) => setModalNote(event.target.value)} placeholder="Ex.: entregue limpo e conferido" /></div>
          {modalError && <div className="notice notice-error" role="alert">{modalError}</div>}
          <div className="action-modal-buttons"><button type="button" className="smallbtn" onClick={() => setActionModal(null)}>Cancelar</button>
            <button className="primary" disabled={busy} type="submit">{busy ? "Salvando..." : "Confirmar"}</button></div>
        </form>
      </div>}
    </div>
  );
}

export default App;
