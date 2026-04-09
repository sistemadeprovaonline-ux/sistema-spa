import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase-config';
import { collection, getDocs, doc, setDoc, deleteDoc, query, orderBy, getDoc, updateDoc } from 'firebase/firestore';
import './Admin.css';

const Admin = () => {
  // 🟢 ESTADO DO TOAST NOTIFICATION
  const [toast, setToast] = useState({ visivel: false, mensagem: '', tipo: 'sucesso' });

  // 🟢 ESTADO DO MODAL DE CONFIRMAÇÃO ELEGANTE
  const [dialogoConfirmacao, setDialogoConfirmacao] = useState({
    visivel: false,
    titulo: '',
    mensagem: '',
    textoConfirmar: 'Confirmar',
    acao: null 
  });

  // === ESTADOS DE NAVEGAÇÃO (MODAIS) ===
  const [modalAberto, setModalAberto] = useState(null); // 'identidades' | 'estacoes' | null

  // === ESTADOS DE IDENTIDADE (USUÁRIOS) ===
  const [uid, setUid] = useState('');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [matricula, setMatricula] = useState('');
  const [role, setRole] = useState('aluno');
  const [materias, setMaterias] = useState('');
  const [periodoCurso, setPeriodoCurso] = useState('1º Período'); 
  const [usuarios, setUsuarios] = useState([]);
  const [termoPesquisa, setTermoPesquisa] = useState('');

  // === ESTADOS DE LICENCIAMENTO (MÁQUINAS) ===
  const [maquinas, setMaquinas] = useState([]);
  const [termoPesquisaMaquinas, setTermoPesquisaMaquinas] = useState('');

  // === ESTADOS DO SISTEMA ===
  const [carregando, setCarregando] = useState(true);
  const [status, setStatus] = useState({ tipo: '', msg: '' });
  const [isMobile, setIsMobile] = useState(false);

  // =======================================================
  // 🛡️ INTEGRAÇÃO DE TOASTS
  // =======================================================
  const mostrarToast = (mensagem, tipo = 'sucesso') => {
    setToast({ visivel: true, mensagem, tipo });
    setTimeout(() => setToast({ visivel: false, mensagem: '', tipo: 'sucesso' }), 4000);
  };
  const alertar = (mensagem) => mostrarToast(mensagem, 'sucesso');

  useEffect(() => {
    const checkDevice = () => {
      const mobile = window.innerWidth <= 1024 || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      setIsMobile(mobile);
    };
    checkDevice();
    window.addEventListener('resize', checkDevice);
    
    carregarUsuarios();
    carregarMaquinas();
    
    return () => window.removeEventListener('resize', checkDevice);
  }, []);

  const carregarUsuarios = async () => {
    setCarregando(true);
    try {
      const q = query(collection(db, "usuarios"), orderBy("nome", "asc"));
      const querySnapshot = await getDocs(q);
      const lista = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setUsuarios(lista);
    } catch (error) { console.error(error); } 
    finally { setCarregando(false); }
  };

  const homologarRegistro = async (e) => {
    e.preventDefault();
    try {
      const dados = { nome: nome.trim(), email: email.trim().toLowerCase(), role, dataAtualizacao: new Date() };
      
      if (role === 'aluno') {
        dados.matricula = matricula.trim();
        dados.periodoCurso = periodoCurso; 
      }
      
      if (role === 'professor') {
        dados.materias = materias.split(',').map(m => m.trim()).filter(m => m !== "");
      }
      
      await setDoc(doc(db, "usuarios", uid.trim()), dados);
      setStatus({ tipo: 'success', msg: 'Sucesso!' });
      limparFormulario(); 
      carregarUsuarios();
    } catch (error) { setStatus({ tipo: 'danger', msg: 'Erro.' }); }
  };

  const limparFormulario = () => { 
    setUid(''); setNome(''); setEmail(''); setMatricula(''); setMaterias(''); 
    setRole('aluno'); setPeriodoCurso('1º Período'); 
  };

  const prepararEdicao = (u) => {
    setUid(u.id || ''); 
    setNome(u.nome || ''); 
    setEmail(u.email || ''); 
    setRole(u.role || 'aluno');
    setMatricula(u.matricula || ''); 
    setPeriodoCurso(u.periodoCurso || '1º Período'); 
    setMaterias(u.materias ? u.materias.join(', ') : '');
    
    const modalContent = document.getElementById('modal-content-area');
    if(modalContent) modalContent.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const carregarMaquinas = async () => {
    try {
      const docRef = doc(db, "licenciamento", "idomed_01");
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        setMaquinas(snap.data().maquinas_autorizadas || []);
      }
    } catch (error) {
      console.error("Erro ao carregar lista de máquinas:", error);
    }
  };

  // =======================================================
  // 🟢 FUNÇÕES DO MODAL CUSTOMIZADO
  // =======================================================
  
  const pedirRemocaoAcesso = (id, nomeU) => {
    setDialogoConfirmacao({
      visivel: true,
      titulo: '⚠️ Atenção: Exclusão de Identidade',
      mensagem: `Deseja realmente excluir o usuário "${nomeU}"? Esta ação não pode ser desfeita.`,
      textoConfirmar: 'Sim, Excluir',
      acao: async () => {
        await deleteDoc(doc(db, "usuarios", id));
        alertar(`O acesso de ${nomeU} foi revogado com sucesso.`);
        carregarUsuarios();
        setDialogoConfirmacao({ visivel: false }); 
      }
    });
  };

  const pedirAprovacaoMaquina = (idParaAprovar, nomePC) => {
    setDialogoConfirmacao({
      visivel: true,
      titulo: '⚠️ Atenção: Liberação de Hardware',
      mensagem: `Autorizar o acesso permanente para o computador "${nomePC}"? Ele consumirá 1 licença ativa.`,
      textoConfirmar: 'Sim, Autorizar',
      acao: async () => {
        try {
          const docRef = doc(db, "licenciamento", "idomed_01");
          const novaLista = maquinas.map(m => {
            if (m.id === idParaAprovar) return { ...m, autorizado: true };
            return m;
          });
          
          await updateDoc(docRef, { maquinas_autorizadas: novaLista });
          setMaquinas(novaLista); 
          alertar(`O computador ${nomePC} foi autorizado com sucesso!`);
        } catch (error) {
          console.error("Erro ao aprovar máquina:", error);
          alertar("Ocorreu um erro ao tentar autorizar a máquina.");
        }
        setDialogoConfirmacao({ visivel: false }); 
      }
    });
  };

  const pedirRemocaoMaquina = (idParaRemover, nomePC) => {
    setDialogoConfirmacao({
      visivel: true,
      titulo: '⚠️ Atenção: Desautorização de Máquina',
      mensagem: `Deseja desautorizar o computador "${nomePC}"? Ele não poderá mais acessar o sistema SPA até que haja uma vaga.`,
      textoConfirmar: 'Sim, Desautorizar',
      acao: async () => {
        try {
          const docRef = doc(db, "licenciamento", "idomed_01");
          const novaLista = maquinas.filter(m => m.id !== idParaRemover);
          
          await updateDoc(docRef, { maquinas_autorizadas: novaLista });
          setMaquinas(novaLista); 
          alertar(`O computador ${nomePC} foi removido da licença.`);
        } catch (error) {
          console.error("Erro ao remover máquina:", error);
          alertar("Ocorreu um erro ao tentar desautorizar a máquina.");
        }
        setDialogoConfirmacao({ visivel: false }); 
      }
    });
  };

  const usuariosFiltrados = termoPesquisa.trim().length >= 2 
    ? usuarios.filter(u => 
        (u.nome && u.nome.toLowerCase().includes(termoPesquisa.toLowerCase())) ||
        (u.email && u.email.toLowerCase().includes(termoPesquisa.toLowerCase())) ||
        (u.matricula && u.matricula.toLowerCase().includes(termoPesquisa.toLowerCase()))
      )
    : [];

  const maquinasFiltradas = termoPesquisaMaquinas.trim().length >= 2 
    ? maquinas.filter(m => 
        (m.hostname && m.hostname.toLowerCase().includes(termoPesquisaMaquinas.toLowerCase())) ||
        (m.mac && m.mac.toLowerCase().includes(termoPesquisaMaquinas.toLowerCase()))
      )
    : maquinas.filter(m => m.autorizado === false);

  // 🟢 NOVA TELA DE BLOQUEIO MOBILE PARA ADMIN
  if (isMobile) {
    return (
      <div className="bloqueio-mobile">
        <div className="bloqueio-content">
          <div className="logo-circle">SPA</div>
          <h2 style={{ color: 'var(--theme-dark)' }}>Acesso Restrito</h2>
          <p style={{ color: '#475569', fontSize: '15px', lineHeight: '1.6' }}>
            O Painel de Administração do SPA foi projetado para oferecer a melhor experiência e segurança em telas maiores. Para gerenciar identidades e licenças, por favor, <strong>acesse através de um computador (Desktop ou Notebook)</strong>.
          </p>
          <span className="badge-desktop">💻 Utilize um Computador</span>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page-wrapper">
      
      {/* DASHBOARD PRINCIPAL */}
      <div className="admin-container" style={{ display: modalAberto ? 'none' : 'block', marginTop: '50px' }}>
        <header className="admin-header" style={{ textAlign: 'center', marginBottom: '40px' }}>
          <h1 style={{ color: '#ffffff' }}>Painel de Controle Administrador</h1>
          <p style={{ color: '#cbd5e1' }}>Selecione o módulo que deseja gerenciar.</p>
        </header>

        <div style={{ display: 'flex', gap: '30px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <div 
            onClick={() => setModalAberto('identidades')}
            style={{ 
              background: 'white', padding: '40px', borderRadius: '15px', width: '350px', 
              textAlign: 'center', cursor: 'pointer', border: '2px solid var(--theme-opt-border)', 
              boxShadow: '0 10px 25px rgba(0,0,0,0.05)', transition: 'transform 0.3s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-5px)'}
            onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
          >
            <div style={{ fontSize: '60px', marginBottom: '20px' }}>👥</div>
            <h2 style={{ color: 'var(--theme-dark)', marginBottom: '10px' }}>Gestão de Identidades</h2>
            <p style={{ color: '#666', fontSize: '14px' }}>Controle de credenciais, matrículas, alunos e professores.</p>
          </div>

          <div 
            onClick={() => setModalAberto('estacoes')}
            style={{ 
              background: 'white', padding: '40px', borderRadius: '15px', width: '350px', 
              textAlign: 'center', cursor: 'pointer', border: '2px solid var(--theme-opt-border)', 
              boxShadow: '0 10px 25px rgba(0,0,0,0.05)', transition: 'transform 0.3s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-5px)'}
            onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
          >
            <div style={{ fontSize: '60px', marginBottom: '20px' }}>💻</div>
            <h2 style={{ color: 'var(--theme-dark)', marginBottom: '10px' }}>Gestão de Estações</h2>
            <p style={{ color: '#666', fontSize: '14px' }}>Controle de licenças, acessos de hardware e bloqueios (Limite: 10).</p>
          </div>
        </div>
      </div>

      {/* MODAL: GESTÃO DE IDENTIDADES */}
      {modalAberto === 'identidades' && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.8)', zIndex: 100, display: 'flex', justifyContent: 'center', alignItems: 'center', backdropFilter: 'blur(5px)' }}>
          <div id="modal-content-area" style={{ backgroundColor: '#f8fafc', width: '95%', maxWidth: '1200px', maxHeight: '90vh', overflowY: 'auto', borderRadius: '15px', padding: '30px', position: 'relative', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
            
            <button onClick={() => setModalAberto(null)} style={{ position: 'absolute', top: '20px', right: '20px', background: '#ef4444', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '16px', zIndex: 10 }}>
              ✖ Fechar Painel
            </button>

            <header className="admin-header" style={{ marginTop: '0' }}>
              <h2 style={{ color: 'var(--theme-dark)' }}>Gestão de Identidades</h2>
              <p style={{ color: '#475569' }}>Controle de credenciais, matrículas e atrelecimento de disciplinas aos docentes.</p>
            </header>

            <div className="admin-card">
              <form onSubmit={homologarRegistro}>
                <div className="admin-form-grid">
                  <div>
                    <label className="admin-label">ID de Sistema (UID)</label>
                    <input type="text" value={uid} onChange={(e) => setUid(e.target.value)} required className="admin-input" placeholder="Cole o UID do Firebase" />
                  </div>
                  <div>
                    <label className="admin-label">Nome Completo</label>
                    <input type="text" value={nome} onChange={(e) => setNome(e.target.value)} required className="admin-input" placeholder="Nome do usuário" />
                  </div>
                  <div>
                    <label className="admin-label">E-mail</label>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="admin-input" placeholder="usuario@instituicao.edu" />
                  </div>
                  <div>
                    <label className="admin-label">Perfil de Acesso</label>
                    <select value={role} onChange={(e) => setRole(e.target.value)} className="admin-select">
                      <option value="aluno">Discente (Aluno)</option>
                      <option value="professor">Docente (Professor)</option>
                      <option value="admin">Administrador</option>
                    </select>
                  </div>

                  {role === 'aluno' && (
                    <>
                      <div>
                        <label className="admin-label">Matrícula</label>
                        <input type="text" value={matricula} onChange={(e) => setMatricula(e.target.value)} className="admin-input" placeholder="Ex: 2026101" />
                      </div>
                      <div>
                        <label className="admin-label">Turma / Período Atual</label>
                        <select value={periodoCurso} onChange={(e) => setPeriodoCurso(e.target.value)} className="admin-select">
                          <option value="1º Período">1º Período</option>
                          <option value="2º Período">2º Período</option>
                          <option value="3º Período">3º Período</option>
                          <option value="4º Período">4º Período</option>
                          <option value="5º Período">5º Período</option>
                          <option value="6º Período">6º Período</option>
                          <option value="7º Período">7º Período</option>
                          <option value="8º Período">8º Período</option>
                          <option value="Internato">Internato (9º ao 12º)</option>
                        </select>
                      </div>
                    </>
                  )}

                  {role === 'professor' && (
                    <div className="admin-col-span-2" style={{ gridColumn: 'span 2' }}>
                      <label className="admin-label">Disciplinas Atreladas (Separe por vírgula)</label>
                      <input type="text" value={materias} onChange={(e) => setMaterias(e.target.value)} className="admin-input" placeholder="Ex: Anatomia Humana, Fisiologia" />
                    </div>
                  )}
                </div>
                <div className="admin-btn-group">
                  <button type="submit" className="admin-btn-primary">Homologar Usuário</button>
                  <button type="button" onClick={limparFormulario} className="admin-btn-secondary">Limpar Form</button>
                </div>
              </form>
            </div>

            <section className="admin-table-container">
              <div style={{ padding: '20px', backgroundColor: 'var(--theme-opt-bg)', borderBottom: '2px solid var(--theme-opt-border)' }}>
                <label className="admin-label" style={{ display: 'block', marginBottom: '8px', fontSize: '15px', color: 'var(--theme-dark)' }}>
                  🔍 Pesquisar Usuário (Nome, E-mail ou Matrícula)
                </label>
                <input 
                  type="text" 
                  placeholder="Digite para buscar e revelar o usuário..." 
                  value={termoPesquisa}
                  onChange={(e) => setTermoPesquisa(e.target.value)}
                  className="admin-input"
                  style={{ width: '100%', maxWidth: '600px', backgroundColor: 'white' }}
                />
              </div>

              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Usuário</th>
                    <th>Perfil</th>
                    <th>Detalhes Acadêmicos</th>
                    <th style={{ textAlign: 'right' }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {usuariosFiltrados.length === 0 ? (
                    <tr>
                      <td colSpan="4" style={{ textAlign: 'center', padding: '40px 20px', color: '#666' }}>
                        {termoPesquisa.length < 2 
                          ? 'Digite pelo menos 2 letras na barra de pesquisa acima para encontrar um usuário.' 
                          : 'Nenhum usuário localizado com este termo.'}
                      </td>
                    </tr>
                  ) : (
                    usuariosFiltrados.map(u => (
                      <tr key={u.id}>
                        <td>
                          <strong>{u.nome}</strong><br/>
                          <span style={{ fontSize: '13px', color: '#4b5563' }}>{u.email}</span>
                        </td>
                        <td><span className={`admin-role-badge badge-${u.role}`}>{u.role}</span></td>
                        <td>
                          {u.role === 'professor' && u.materias && (
                            <div className="materias-cell-list">
                              {u.materias.map((m, idx) => (
                                <span key={idx} className="materia-badge">{m}</span>
                              ))}
                            </div>
                          )}
                          {u.role === 'aluno' && (
                            <div>
                              <div className="detalhe-aluno">RA: {u.matricula || 'N/D'}</div>
                              <div style={{fontSize: '11px', color: 'var(--theme-teal)', fontWeight: '900', marginTop: '4px', textTransform: 'uppercase'}}>{u.periodoCurso || 'Sem Período Registrado'}</div>
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button onClick={() => prepararEdicao(u)} className="admin-action-btn btn-edit">Editar</button>
                          <button onClick={() => pedirRemocaoAcesso(u.id, u.nome)} className="admin-action-btn btn-delete">Excluir</button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>
          </div>
        </div>
      )}

      {/* MODAL: GESTÃO DE ESTAÇÕES */}
      {modalAberto === 'estacoes' && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.8)', zIndex: 100, display: 'flex', justifyContent: 'center', alignItems: 'center', backdropFilter: 'blur(5px)' }}>
          <div style={{ backgroundColor: '#f8fafc', width: '95%', maxWidth: '1200px', maxHeight: '90vh', overflowY: 'auto', borderRadius: '15px', padding: '30px', position: 'relative', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
            
            <button onClick={() => setModalAberto(null)} style={{ position: 'absolute', top: '20px', right: '20px', background: '#ef4444', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '16px', zIndex: 10 }}>
              ✖ Fechar Painel
            </button>

            <header className="admin-header" style={{ marginTop: '0' }}>
              <h2 style={{ color: 'var(--theme-dark)' }}>Gestão de Estações (Controle de Licença)</h2>
              <p style={{ color: '#475569' }}>Supervisão dos computadores físicos autorizados a operar o sistema. O limite contratado é de <strong style={{ color: 'var(--theme-dark)' }}>10 máquinas simultâneas</strong>.</p>
            </header>
            
            <section className="admin-table-container">
              <div style={{ padding: '20px', backgroundColor: 'var(--theme-opt-bg)', borderBottom: '2px solid var(--theme-opt-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '20px', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: '300px' }}>
                    <label className="admin-label" style={{ display: 'block', marginBottom: '8px', fontSize: '15px', color: 'var(--theme-dark)' }}>
                      🔍 Pesquisar Estação (Hostname ou MAC)
                    </label>
                    <input 
                      type="text" 
                      placeholder="Digite o nome da máquina ou MAC para gerenciar..." 
                      value={termoPesquisaMaquinas}
                      onChange={(e) => setTermoPesquisaMaquinas(e.target.value)}
                      className="admin-input"
                      style={{ width: '100%', backgroundColor: 'white' }}
                    />
                  </div>
                  <div style={{ padding: '12px 20px', background: 'white', borderRadius: '8px', border: '1px solid var(--theme-opt-border)' }}>
                    <span style={{ fontWeight: 'bold', color: 'var(--theme-dark)' }}>
                      Total em Uso: <span style={{ color: maquinas.length >= 10 ? '#ef4444' : 'var(--theme-teal)' }}>{maquinas.length} / 10</span>
                    </span>
                  </div>
                </div>
              </div>
              
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Identificação (Hostname)</th>
                    <th>Endereço MAC (Placa de Rede)</th>
                    <th>Data do 1º Acesso</th>
                    <th style={{ textAlign: 'right' }}>Ação de Segurança</th>
                  </tr>
                </thead>
                <tbody>
                  {maquinasFiltradas.length === 0 ? (
                    <tr>
                      <td colSpan="4" style={{ textAlign: 'center', padding: '40px 20px', color: '#666' }}>
                        {termoPesquisaMaquinas.length < 2 
                          ? '✅ Nenhuma máquina aguardando liberação. Digite na barra acima para pesquisar as estações já autorizadas.' 
                          : 'Nenhuma estação localizada com este termo.'}
                      </td>
                    </tr>
                  ) : (
                    maquinasFiltradas.map((maq, index) => (
                      <tr key={index}>
                        <td>
                          <strong>{maq.hostname || 'Máquina Legada'}</strong>
                          {maq.autorizado === false && (
                            <span style={{ marginLeft: '10px', background: '#f59e0b', color: 'white', padding: '2px 8px', borderRadius: '10px', fontSize: '11px', fontWeight: 'bold' }}>Pendente</span>
                          )}
                        </td>
                        <td>
                          <span style={{ fontFamily: 'monospace', background: '#f1f5f9', padding: '4px 8px', borderRadius: '4px', border: '1px solid #e2e8f0', color: '#475569', fontSize: '13px' }}>
                            {maq.mac || maq.id}
                          </span>
                        </td>
                        <td>
                          {maq.data_registro 
                            ? new Date(maq.data_registro).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute:'2-digit' }) 
                            : 'Desconhecida'}
                        </td>
                        <td style={{ textAlign: 'right', display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                          {maq.autorizado === false && (
                            <button 
                              onClick={() => pedirAprovacaoMaquina(maq.id, maq.hostname)} 
                              style={{ background: 'var(--theme-teal)', color: 'white', border: 'none', padding: '8px 15px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
                            >
                              Aprovar
                            </button>
                          )}
                          <button 
                            onClick={() => pedirRemocaoMaquina(maq.id, maq.hostname)} 
                            className="admin-action-btn btn-delete"
                          >
                            Remover
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* 🟢 MODAL DE CONFIRMAÇÃO ELEGANTE */}
      {/* ========================================== */}
      {dialogoConfirmacao.visivel && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.85)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999, padding: '20px' }}>
          <div style={{ backgroundColor: 'white', padding: '40px', borderRadius: '15px', maxWidth: '500px', width: '100%', textAlign: 'center', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)' }}>
            <h2 style={{ color: 'var(--theme-dark)', fontSize: '24px', marginBottom: '20px', fontWeight: 'bold' }}>
              {dialogoConfirmacao.titulo}
            </h2>
            <p style={{ color: '#475569', fontSize: '16px', marginBottom: '40px', lineHeight: '1.6' }}>
              {dialogoConfirmacao.mensagem}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '15px' }}>
              <button 
                onClick={() => setDialogoConfirmacao({ ...dialogoConfirmacao, visivel: false })}
                style={{ padding: '12px 24px', borderRadius: '8px', border: 'none', backgroundColor: '#e2e8f0', color: '#475569', fontWeight: 'bold', cursor: 'pointer', fontSize: '15px' }}
              >
                Cancelar
              </button>
              <button 
                onClick={dialogoConfirmacao.acao}
                style={{ padding: '12px 24px', borderRadius: '8px', border: 'none', backgroundColor: 'var(--theme-teal)', color: 'white', fontWeight: 'bold', cursor: 'pointer', fontSize: '15px' }}
              >
                {dialogoConfirmacao.textoConfirmar}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST NOTIFICATION */}
      {toast.visivel && (
        <div style={{
          position: 'fixed', bottom: '30px', right: '30px',
          backgroundColor: toast.tipo === 'sucesso' ? '#10b981' : '#ef4444',
          color: 'white', padding: '16px 24px', borderRadius: '12px',
          boxShadow: '0 10px 25px rgba(0,0,0,0.2)', zIndex: 9999,
          display: 'flex', alignItems: 'center', gap: '12px',
          fontWeight: '600', fontSize: '15px',
          animation: 'slideInRight 0.3s ease-out forwards'
        }}>
          <span style={{ fontSize: '20px' }}>{toast.tipo === 'sucesso' ? '✅' : '⚠️'}</span>
          {toast.mensagem}
        </div>
      )}
    </div>
  );
};

export default Admin;