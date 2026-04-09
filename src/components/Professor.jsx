import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase-config';
import { collection, addDoc, getDocs, query, orderBy, doc, getDoc, deleteDoc, where } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import './Professor.css';
import ManualDocenteModal from './ManualDocenteModal';

const Professor = () => {
  const [isMobile, setIsMobile] = useState(false);

  // === ESTADOS DE FORMULÁRIO ===
  const anoAtual = new Date().getFullYear();
  const [titulo, setTitulo] = useState('');
  const [tempo, setTempo] = useState(60);
  const [materiaSelecionada, setMateriaSelecionada] = useState('');
  const [materiasPermitidas, setMateriasPermitidas] = useState([]);
  const [semestre, setSemestre] = useState(`${anoAtual} - 1º Semestre`);
  const [periodoAlvo, setPeriodoAlvo] = useState('Todos'); 
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');

  // === ESTADOS DE QUESTÕES ===
  const [textoImportacao, setTextoImportacao] = useState('');
  const [mostrarImportador, setMostrarImportador] = useState(false);
  const [perguntas, setPerguntas] = useState([]);
  
  // === ESTADOS DO SISTEMA ===
  const [minhasProvas, setMinhasProvas] = useState([]);
  const [termoPesquisaProvas, setTermoPesquisaProvas] = useState(''); 
  const [carregandoDados, setCarregandoDados] = useState(false);
  const [mostrarModalAjuda, setMostrarModalAjuda] = useState(false);
  const [periodosProvasAbertos, setPeriodosProvasAbertos] = useState({});

  // === MODAIS PADRONIZADOS ===
  const [modalAlerta, setModalAlerta] = useState(null); 
  const [dialogoConfirmacao, setDialogoConfirmacao] = useState(null); 

  useEffect(() => {
    const checkDevice = () => {
      const mobile = window.innerWidth <= 1024 || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      setIsMobile(mobile);
    };
    checkDevice();
    window.addEventListener('resize', checkDevice);
    return () => window.removeEventListener('resize', checkDevice);
  }, []);

  // Timeout de Inatividade (30 Minutos)
  useEffect(() => {
    let timeoutId;
    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        signOut(auth).then(() => {
          setModalAlerta({
            titulo: "⚠️ Sessão Expirada",
            mensagem: "Para proteger seus dados, você foi desconectado devido à inatividade."
          });
          setTimeout(() => window.location.reload(), 3000);
        });
      }, 1800000); 
    };
    const eventos = ['mousemove', 'keydown', 'scroll', 'click'];
    eventos.forEach(evento => window.addEventListener(evento, resetTimer));
    resetTimer();
    return () => {
      clearTimeout(timeoutId);
      eventos.forEach(evento => window.removeEventListener(evento, resetTimer));
    };
  }, []);

  useEffect(() => {
    const carregarPerfilDocente = async () => {
      if (auth.currentUser) {
        const docRef = doc(db, "usuarios", auth.currentUser.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const dados = docSnap.data();
          const listaMaterias = dados.materias || ["Geral"];
          setMateriasPermitidas(listaMaterias);
          setMateriaSelecionada(listaMaterias[0]);
        }
        carregarMinhasProvas();
      }
    };
    carregarPerfilDocente();
  }, []);

  const carregarMinhasProvas = async () => {
    setCarregandoDados(true);
    try {
      const userUid = auth.currentUser.uid;
      const qTentativas = query(collection(db, "tentativas"));
      const snapTentativas = await getDocs(qTentativas);
      const provasEmUso = new Set();
      snapTentativas.docs.forEach(d => provasEmUso.add(d.data().provaId));

      const qProvas = query(collection(db, "provas"), where("idProfessor", "==", userUid));
      const snapProvas = await getDocs(qProvas);
      
      const listaProvas = snapProvas.docs.map(d => ({
        id: d.id,
        ...d.data(),
        bloqueada: provasEmUso.has(d.id)
      }));

      listaProvas.sort((a, b) => (b.dataCriacao?.toDate() || 0) - (a.dataCriacao?.toDate() || 0));
      setMinhasProvas(listaProvas);

      const agrupado = listaProvas.reduce((acc, prova) => {
        const s = prova.semestre || "Semestre não definido";
        if (!acc[s]) acc[s] = [];
        acc[s].push(prova);
        return acc;
      }, {});
      const periodos = Object.keys(agrupado).sort().reverse();
      if (periodos.length > 0) setPeriodosProvasAbertos({ [periodos[0]]: true });

    } catch (error) { console.error(error); }
    setCarregandoDados(false);
  };

  const mostrarAviso = (titulo, mensagem) => setModalAlerta({ titulo, mensagem });

  const excluirAvaliacao = (id, tituloProva) => {
    setDialogoConfirmacao({
      titulo: "⚠️ Confirmar Exclusão",
      mensagem: `Tem certeza que deseja EXCLUIR a avaliação "${tituloProva}"? Essa ação é irreversível.`,
      textoConfirmar: "Sim, Excluir",
      acao: async () => {
        try {
          await deleteDoc(doc(db, "provas", id));
          mostrarAviso("Sucesso", "Avaliação removida do servidor.");
          carregarMinhasProvas();
        } catch (e) { mostrarAviso("Erro", "Falha ao excluir."); }
        setDialogoConfirmacao(null);
      }
    });
  };

  const excluirQuestao = (index) => {
    setDialogoConfirmacao({
      titulo: "Remover Item",
      mensagem: `Deseja remover a Questão ${index + 1} da estrutura da prova?`,
      textoConfirmar: "Remover",
      acao: () => {
        setPerguntas(perguntas.filter((_, i) => i !== index));
        setDialogoConfirmacao(null);
      }
    });
  };

  const homologarExame = async (e) => {
    e.preventDefault();
    if (perguntas.length === 0) return mostrarAviso("Estrutura Vazia", "Adicione pelo menos uma questão antes de homologar.");
    if (!dataInicio || !dataFim) return mostrarAviso("Agendamento Pendente", "Defina as datas de início e término.");
    
    const dInicio = new Date(dataInicio);
    const dFim = new Date(dataFim);
    if (dInicio >= dFim) return mostrarAviso("Erro de Cronologia", "O fechamento deve ser posterior à abertura.");

    setDialogoConfirmacao({
      titulo: "🚀 Confirmar Publicação?",
      mensagem: `Verifique as datas de disponibilidade:\n\n📅 Abertura: ${dInicio.toLocaleString('pt-BR')}\n⌛ Fechamento: ${dFim.toLocaleString('pt-BR')}\n\nAs datas estão corretas? A prova ficará visível para os alunos apenas neste intervalo.`,
      textoConfirmar: "Sim, Datas Corretas",
      acao: async () => {
        try {
          await addDoc(collection(db, "provas"), {
            titulo, materia: materiaSelecionada, semestre, tempoMinutos: Number(tempo),
            periodoAlvo, dataHoraInicio: dataInicio, dataHoraFim: dataFim,
            perguntas, idProfessor: auth.currentUser.uid, dataCriacao: new Date(), revisaoLiberada: false
          });
          mostrarAviso("✅ Sucesso", "Avaliação homologada e agendada com sucesso!");
          setTitulo(''); setPerguntas([]); setDataInicio(''); setDataFim('');
          carregarMinhasProvas(); 
        } catch (error) { mostrarAviso("Erro", "Falha ao salvar no banco de dados."); }
        setDialogoConfirmacao(null);
      }
    });
  };

  const processarImportacaoMassa = () => {
    const blocos = textoImportacao.split(/\n\s*\n/).filter(b => b.trim() !== '');
    const novasPerguntas = [];
    blocos.forEach(bloco => {
      const linhas = bloco.split('\n').map(l => l.trim()).filter(l => l !== '');
      if (linhas.length === 1) novasPerguntas.push({ tipo: 'discursiva', enunciado: linhas[0], gabaritoEsperado: '' });
      else if (linhas.length === 2 && !linhas[1].startsWith('*') && !linhas[1].startsWith('+')) {
        novasPerguntas.push({ tipo: 'discursiva', enunciado: linhas[0], gabaritoEsperado: linhas[1].replace(/^>\s*/, '') });
      } else if (linhas.length >= 2) {
        const enunciado = linhas[0];
        let indiceCorreto = 0; 
        const opcoesRaw = linhas.slice(1, 5);
        const opcoesLimpas = opcoesRaw.map((linha, index) => {
          if (linha.startsWith('*') || linha.endsWith('*') || linha.startsWith('+') || linha.endsWith('+')) {
            indiceCorreto = index;
            return linha.replace(/^[*+]/, '').replace(/[*+]$/, '').replace(/^[a-eA-E0-9][).:-]\s*/, '').trim();
          }
          return linha.replace(/^[a-eA-E0-9][).:-]\s*/, '').trim();
        });
        while (opcoesLimpas.length < 4) opcoesLimpas.push('');
        novasPerguntas.push({ tipo: 'objetiva', enunciado, opcoes: opcoesLimpas, correta: indiceCorreto });
      }
    });
    if (perguntas.length + novasPerguntas.length > 50) return mostrarAviso("Limite Excedido", "Máximo de 50 questões por prova.");
    setPerguntas([...perguntas, ...novasPerguntas]);
    setTextoImportacao(''); setMostrarImportador(false);
  };

  const adicionarItemManual = (tipo = 'objetiva') => {
    if (perguntas.length >= 50) return mostrarAviso("Limite Excedido", "Máximo de 50 questões.");
    const novoItem = tipo === 'objetiva' 
      ? { tipo: 'objetiva', enunciado: '', opcoes: ['', '', '', ''], correta: 0 }
      : { tipo: 'discursiva', enunciado: '', gabaritoEsperado: '' };
    setPerguntas([...perguntas, novoItem]);
  };

  const atualizarItem = (index, campo, valor, opcaoIndex = null) => {
    const novasPerguntas = [...perguntas];
    if (campo === 'opcao') novasPerguntas[index].opcoes[opcaoIndex] = valor;
    else novasPerguntas[index][campo] = valor;
    setPerguntas(novasPerguntas);
  };

  // 🟢 FILTRAGEM INTELIGENTE DAS PROVAS
  const provasFiltradas = minhasProvas.filter(prova =>
    prova.titulo.toLowerCase().includes(termoPesquisaProvas.toLowerCase()) ||
    prova.materia.toLowerCase().includes(termoPesquisaProvas.toLowerCase())
  );

  const provasAgrupadas = provasFiltradas.reduce((acc, prova) => {
    const s = prova.semestre || "Semestre não definido";
    if (!acc[s]) acc[s] = [];
    acc[s].push(prova);
    return acc;
  }, {});

  // 🟢 NOVA TELA DE BLOQUEIO MOBILE PARA DOCENTES
  if (isMobile) {
    return (
      <div className="bloqueio-mobile">
        <div className="bloqueio-content">
          <div className="logo-circle">SPA</div>
          <h2 style={{ color: 'var(--theme-dark)' }}>Acesso Restrito</h2>
          <p style={{ color: '#475569', fontSize: '15px', lineHeight: '1.6' }}>
            A criação de avaliações e a importação de questões exigem uma tela maior para o correto preenchimento e formatação. Por favor, <strong>acesse através de um computador (Desktop ou Notebook)</strong>.
          </p>
          <span className="badge-desktop">💻 Utilize um Computador</span>
        </div>
      </div>
    );
  }

  return (
    <div className="prof-page-wrapper">
      
      {/* 🟢 MODAL DE AVISO (OK) */}
      {modalAlerta && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, backdropFilter: 'blur(3px)' }}>
          <div style={{ background: 'white', padding: '30px', borderRadius: '15px', maxWidth: '450px', width: '90%', textAlign: 'center', boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
            <h2 style={{ color: 'var(--theme-dark)', marginTop: 0, fontSize: '22px' }}>{modalAlerta.titulo}</h2>
            <p style={{ color: '#555', fontSize: '16px', lineHeight: '1.5', margin: '20px 0' }}>{modalAlerta.mensagem}</p>
            <button onClick={() => setModalAlerta(null)} style={{ width: '100%', padding: '12px', background: 'var(--theme-teal)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>OK, Entendi</button>
          </div>
        </div>
      )}

      {/* 🟢 MODAL DE CONFIRMAÇÃO (SIM/CANCELAR) */}
      {dialogoConfirmacao && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, backdropFilter: 'blur(3px)' }}>
          <div style={{ background: 'white', padding: '30px', borderRadius: '15px', maxWidth: '500px', width: '90%', textAlign: 'center', boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
            <h2 style={{ color: 'var(--theme-dark)', marginTop: 0, fontSize: '22px' }}>{dialogoConfirmacao.titulo}</h2>
            <p style={{ color: '#555', fontSize: '16px', lineHeight: '1.5', margin: '20px 0', whiteSpace: 'pre-line' }}>{dialogoConfirmacao.mensagem}</p>
            <div style={{ display: 'flex', gap: '15px', justifyContent: 'center' }}>
              <button onClick={() => setDialogoConfirmacao(null)} style={{ padding: '12px 24px', background: '#e2e8f0', color: '#475569', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Cancelar</button>
              <button onClick={dialogoConfirmacao.acao} style={{ padding: '12px 24px', background: 'var(--theme-teal)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>{dialogoConfirmacao.textoConfirmar}</button>
            </div>
          </div>
        </div>
      )}

      {/* 🟢 MODAL DE AJUDA COMPONENTIZADO */}
      {mostrarModalAjuda && <ManualDocenteModal onClose={() => setMostrarModalAjuda(false)} />}

      <div className="prof-container">
        <header className="prof-header">
          <div className="prof-header-text">
            <h2 style={{color: '#ffffff'}}>Gestão de Avaliações Modulares</h2>
            <p style={{color: '#cbd5e1'}}>Status da Edição Atual: <b>{perguntas.length} de 50 itens preenchidos</b></p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="button" onClick={() => setMostrarImportador(!mostrarImportador)} className="prof-btn-outline">
              {mostrarImportador ? '✕ Fechar Assistente' : '📥 Importação Inteligente'}
            </button>
            <button type="button" onClick={() => setMostrarModalAjuda(true)} className="prof-btn-outline" style={{ backgroundColor: 'var(--theme-teal)', color: 'white', borderColor: 'var(--theme-teal)' }}>❓ Ajuda</button>
          </div>
        </header>

        {mostrarImportador && (
          <div className="prof-card" style={{ border: '2px dashed var(--theme-cyan)', backgroundColor: 'rgba(173, 214, 213, 0.9)' }}>
            <h3 style={{ color: 'var(--theme-dark)', marginTop: 0, fontWeight: 900 }}>💡 Assistente de Importação Rápida</h3>
            <textarea rows="8" value={textoImportacao} onChange={(e) => setTextoImportacao(e.target.value)} className="prof-textarea" style={{backgroundColor: 'white'}} placeholder="*Certa&#10;Errada..." />
            <button type="button" onClick={processarImportacaoMassa} className="prof-btn-primary" style={{width: '100%', marginTop: '15px'}}>Extrair Questões</button>
          </div>
        )}
        
        <form onSubmit={homologarExame} className="prof-card">
          <div className="prof-form-grid" style={{ gridTemplateColumns: '2fr 1fr' }}>
            <div>
              <label className="prof-label">Designação / Título do Exame</label>
              <input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value)} required placeholder="Ex: Prova N1" className="prof-input"/>
            </div>
           <div>
              <label className="prof-label">Turma / Período Alvo</label>
              <select value={periodoAlvo} onChange={(e) => setPeriodoAlvo(e.target.value)} className="prof-select">
                <option value="Todos">Todas as Turmas (Livre)</option>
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
          </div>

          <div className="prof-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
             <div>
              <label className="prof-label">Unidade Curricular (Matéria)</label>
              <select value={materiaSelecionada} onChange={(e) => setMateriaSelecionada(e.target.value)} className="prof-select">
                {materiasPermitidas.map((m, i) => <option key={i} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="prof-label">Duração (Minutos)</label>
              <input type="number" value={tempo} onChange={(e) => setTempo(e.target.value)} required className="prof-input" />
            </div>
          </div>

          <h3 style={{color: 'var(--theme-dark)', fontWeight: 900, fontSize: '18px', borderBottom: '2px solid var(--theme-opt-border)', paddingBottom: '10px', marginTop: '30px', marginBottom: '20px'}}>
            🗓️ Agendamento e Liberação
          </h3>
          <div className="prof-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div>
              <label className="prof-label">Abertura da Avaliação</label>
              <input type="datetime-local" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} required className="prof-input" />
            </div>
            <div>
              <label className="prof-label">Fechamento (Prazo Final)</label>
              <input type="datetime-local" value={dataFim} onChange={(e) => setDataFim(e.target.value)} required className="prof-input" />
            </div>
          </div>

          <h3 style={{color: 'var(--theme-dark)', fontWeight: 900, fontSize: '20px', borderBottom: '2px solid var(--theme-opt-border)', paddingBottom: '10px', marginTop: '30px', marginBottom: '20px'}}>Estrutura do Instrumento</h3>
          
          {perguntas.map((p, i) => (
            <div key={i} className="prof-question-card">
              <button type="button" onClick={() => excluirQuestao(i)} className="prof-btn-remove">🗑️ Remover</button>
              <label className="prof-label" style={{color: 'var(--theme-teal)'}}>Enunciado - Item {i + 1}</label>
              <textarea rows="3" className="prof-textarea" style={{ backgroundColor: '#062120', color: 'white' }} value={p.enunciado} onChange={(e) => atualizarItem(i, 'enunciado', e.target.value)} required />
              {p.tipo !== 'discursiva' ? (
                <div style={{ display: 'grid', gap: '10px', marginTop: '15px' }}>
                  {p.opcoes?.map((opt, oi) => (
                    <div key={oi} className={`prof-option-row ${p.correta === oi ? 'correct' : ''}`}>
                      <input type="radio" checked={p.correta === oi} onChange={() => atualizarItem(i, 'correta', oi)} />
                      <input type="text" value={opt} onChange={(e) => atualizarItem(i, 'opcao', e.target.value, oi)} required className="prof-option-input" />
                    </div>
                  ))}
                </div>
              ) : (
                <textarea rows="2" className="prof-textarea" style={{ marginTop: '15px' }} value={p.gabaritoEsperado || ''} onChange={(e) => atualizarItem(i, 'gabaritoEsperado', e.target.value)} placeholder="Gabarito esperado..." />
              )}
            </div>
          ))}

          <div style={{ display: 'flex', gap: '15px', marginTop: '30px' }}>
            <button type="button" onClick={() => adicionarItemManual('objetiva')} className="prof-btn-secondary">+ Múltipla Escolha</button>
            <button type="button" onClick={() => adicionarItemManual('discursiva')} className="prof-btn-secondary">+ Discursiva</button>
            <button type="submit" className="prof-btn-primary" style={{ marginLeft: 'auto' }}>✔ Homologar Avaliação</button>
          </div>
        </form>

        {/* 🟢 DASHBOARD DE PROVAS ATUALIZADO */}
        <div className="prof-card" style={{marginTop: '40px', borderTop: '5px solid var(--theme-teal)'}}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '15px', marginBottom: '25px' }}>
            <h3 style={{color: 'var(--theme-dark)', fontWeight: 900, margin: 0}}>📋 Minhas Avaliações Publicadas</h3>
            
            <div style={{ flex: '1', minWidth: '250px', maxWidth: '400px' }}>
              <input 
                type="text" 
                placeholder="🔍 Buscar por Título ou Matéria..." 
                value={termoPesquisaProvas}
                onChange={(e) => setTermoPesquisaProvas(e.target.value)}
                style={{ width: '100%', padding: '10px 15px', borderRadius: '8px', border: '1px solid var(--theme-opt-border)', outline: 'none' }}
              />
            </div>
          </div>

          {carregandoDados ? <p style={{ color: '#666', textAlign: 'center' }}>Sincronizando avaliações...</p> : 
            Object.keys(provasAgrupadas).length === 0 ? <p style={{ color: '#666', textAlign: 'center' }}>Nenhuma avaliação encontrada.</p> :
            Object.keys(provasAgrupadas).map(sem => (
            <div key={sem} style={{ marginBottom: '25px' }}>
              <div onClick={() => setPeriodosProvasAbertos(prev => ({ ...prev, [sem]: !prev[sem] }))} className="prof-periodo-header" style={{backgroundColor: 'var(--theme-dark)', color: 'var(--theme-cyan)', padding: '12px 20px', borderRadius: '8px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', marginBottom: '15px'}}>
                <span style={{ fontWeight: 'bold' }}>🗓️ {sem}</span>
                <span>{periodosProvasAbertos[sem] ? '▲' : '▼'}</span>
              </div>
              
              {periodosProvasAbertos[sem] && provasAgrupadas[sem].map(prova => (
                <div key={prova.id} style={{ background: 'white', padding: '20px', borderRadius: '12px', border: '1px solid var(--theme-opt-border)', marginBottom: '15px', display: 'flex', flexDirection: 'column', gap: '12px', boxShadow: '0 4px 6px rgba(0,0,0,0.02)', animation: 'fadeIn 0.3s ease' }}>
                  
                  {/* Cabeçalho do Card */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <h4 style={{ margin: 0, color: 'var(--theme-dark)', fontSize: '18px', fontWeight: '900' }}>{prova.titulo}</h4>
                      <span style={{ color: 'var(--theme-teal)', fontWeight: 'bold', fontSize: '14px' }}>{prova.materia}</span>
                    </div>
                    {prova.bloqueada ? (
                      <span style={{ background: '#fee2e2', color: '#ef4444', padding: '6px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 'bold' }}>🔒 Em Uso / Realizada</span>
                    ) : (
                      <span style={{ background: '#dcfce7', color: '#10b981', padding: '6px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 'bold' }}>🟢 Livre para Exclusão</span>
                    )}
                  </div>

                  {/* Informações Estruturais */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px', background: 'var(--theme-opt-bg)', padding: '15px', borderRadius: '8px' }}>
                    <div>
                      <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold', display: 'block', textTransform: 'uppercase' }}>🎯 Turma Alvo</span>
                      <span style={{ color: 'var(--theme-dark)', fontWeight: 'bold', fontSize: '14px' }}>{prova.periodoAlvo}</span>
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold', display: 'block', textTransform: 'uppercase' }}>📝 Estrutura</span>
                      <span style={{ color: 'var(--theme-dark)', fontWeight: 'bold', fontSize: '14px' }}>{prova.perguntas?.length || 0} Questões ({prova.tempoMinutos} min)</span>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold', display: 'block', textTransform: 'uppercase' }}>🗓️ Janela de Disponibilidade</span>
                      <span style={{ color: 'var(--theme-dark)', fontWeight: 'bold', fontSize: '14px' }}>
                        {prova.dataHoraInicio ? new Date(prova.dataHoraInicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'Não definida'} até {prova.dataHoraFim ? new Date(prova.dataHoraFim).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'Não definida'}
                      </span>
                    </div>
                  </div>

                  {/* Ações */}
                  {!prova.bloqueada && (
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '5px' }}>
                      <button onClick={() => excluirAvaliacao(prova.id, prova.titulo)} style={{ background: '#ef4444', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px', transition: 'background 0.3s' }} onMouseEnter={(e) => e.target.style.background = '#dc2626'} onMouseLeave={(e) => e.target.style.background = '#ef4444'}>
                        🗑️ Excluir Avaliação
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Professor;