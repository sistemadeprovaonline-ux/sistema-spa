import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase-config';
import { collection, getDocs, doc, updateDoc, query, where, writeBatch, addDoc } from 'firebase/firestore';
import './PainelCorrecao.css';
import ManualDocenteModal from './ManualDocenteModal';

const PainelCorrecao = () => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkDevice = () => {
      const mobile = window.innerWidth <= 1024 || 
                     /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      setIsMobile(mobile);
    };

    checkDevice();
    window.addEventListener('resize', checkDevice);
    return () => window.removeEventListener('resize', checkDevice);
  }, []);

  const [pendenciasPorPeriodo, setPendenciasPorPeriodo] = useState({});
  const [historicoCompleto, setHistoricoCompleto] = useState([]);
  const [filtroBusca, setFiltroBusca] = useState('');
  const [provas, setProvas] = useState({});
  const [alunos, setAlunos] = useState({});
  const [carregando, setCarregando] = useState(true);
  
  // 🟢 ESTADOS DOS ACORDEÕES (SANFONAS)
  const [periodosAbertos, setPeriodosAbertos] = useState({});
  const [periodosHistoricoAbertos, setPeriodosHistoricoAbertos] = useState({});
  
  const [exameEmConsulta, setExameEmConsulta] = useState(null);
  const [modoRetificacao, setModoRetificacao] = useState(false);
  const [provaSendoEditada, setProvaSendoEditada] = useState(null);
  const [recursosPendentes, setRecursosPendentes] = useState([]);

  const [notasTemporarias, setNotasTemporarias] = useState({});

  // 🟢 ESTADOS DOS MODAIS PADRONIZADOS
  const [modalAlerta, setModalAlerta] = useState(null); 
  const [dialogoConfirmacao, setDialogoConfirmacao] = useState(null); 
  const [modalPrompt, setModalPrompt] = useState(null);
  
  // 🟢 ESTADO DO MODAL DE AJUDA
  const [mostrarModalAjuda, setMostrarModalAjuda] = useState(false);

  useEffect(() => { buscarDados(); }, []);

  const buscarDados = async () => {
    setCarregando(true);
    try {
      const usuariosSnap = await getDocs(collection(db, "usuarios"));
      const mapAlunos = {};
      usuariosSnap.docs.forEach(d => mapAlunos[d.id] = d.data());
      setAlunos(mapAlunos);

      const provasSnap = await getDocs(collection(db, "provas"));
      const mapProvas = {};
      provasSnap.docs.forEach(d => mapProvas[d.id] = { id: d.id, ...d.data() });
      setProvas(mapProvas);

      const tentSnap = await getDocs(collection(db, "tentativas"));
      const todas = tentSnap.docs.map(d => {
        const data = d.data();
        const prova = mapProvas[data.provaId] || {};
        const dt = prova.dataCriacao?.toDate() || new Date();
        const periodo = prova.semestre || `${dt.getFullYear()} - ${dt.getMonth() < 6 ? "1º Semestre" : "2º Semestre"}`;
        return { id: d.id, ...data, periodo };
      });

      const historico = todas.filter(t => t.finalizada);
      setHistoricoCompleto(historico);

      const pendentes = todas.filter(t => t.finalizada && !t.liberada);
      const agPendentes = pendentes.reduce((acc, item) => {
        if (!acc[item.periodo]) acc[item.periodo] = [];
        acc[item.periodo].push(item);
        return acc;
      }, {});
      setPendenciasPorPeriodo(agPendentes);

      // Abre a primeira sanfona de pendências por padrão
      const periodosPend = Object.keys(agPendentes).sort().reverse();
      if (periodosPend.length > 0) setPeriodosAbertos({ [periodosPend[0]]: true });

      // Abre a primeira sanfona do histórico por padrão
      const agHistorico = historico.reduce((acc, item) => {
        if (!acc[item.periodo]) acc[item.periodo] = [];
        acc[item.periodo].push(item);
        return acc;
      }, {});
      const periodosHist = Object.keys(agHistorico).sort().reverse();
      if (periodosHist.length > 0) setPeriodosHistoricoAbertos({ [periodosHist[0]]: true });

      const recSnap = await getDocs(query(collection(db, "recursos"), where("status", "==", "pendente")));
      const listaRecursos = recSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      setRecursosPendentes(listaRecursos);

    } catch (e) { console.error(e); }
    setCarregando(false);
  };

  const mostrarAviso = (titulo, mensagem) => setModalAlerta({ titulo, mensagem });

  const handleNotaChange = (id, valor) => {
    setNotasTemporarias(prev => ({ ...prev, [id]: valor }));
  };

  const homologarNota = async (e, tentativa, notaFinal) => {
    e.stopPropagation();
    
    if (notaFinal === '' || notaFinal === undefined || notaFinal === null) {
      return mostrarAviso("⚠️ Nota Ausente", "Por favor, digite uma nota válida antes de homologar.");
    }

    setCarregando(true);
    
    try {
      await updateDoc(doc(db, "tentativas", tentativa.id), { 
        liberada: true, nota: Number(notaFinal), dataLiberacao: new Date() 
      });

      const alunoInfo = alunos[tentativa.alunoId];
      const provaInfo = provas[tentativa.provaId];

      if (alunoInfo && alunoInfo.email) {
        await addDoc(collection(db, 'mail'), {
          to: alunoInfo.email,
          message: {
            subject: "SPA - Resultado de Avaliação Liberado! 🎓",
            html: `
              <div style="font-family: Arial, sans-serif; color: #004543; max-width: 600px; margin: 0 auto; border: 2px solid #add6d5; border-radius: 10px; overflow: hidden;">
                <div style="background-color: #004543; color: #00dfd3; padding: 25px; text-align: center;">
                  <h2 style="margin: 0; letter-spacing: 1px;">SISTEMA DE PROFICIÊNCIA ACADÊMICA</h2>
                </div>
                <div style="padding: 30px; background-color: #f4f9f9;">
                  <h3 style="color: #007e7a; font-size: 20px;">Olá, ${alunoInfo.nome}!</h3>
                  <p style="font-size: 16px; line-height: 1.6; color: #333;">O corpo docente acabou de homologar o resultado da sua avaliação de <strong>${provaInfo.materia} (${provaInfo.titulo})</strong>.</p>
                  <p style="font-size: 16px; line-height: 1.6; color: #333;">Sua nota final foi registrada como: <strong>${Number(notaFinal).toFixed(1)}</strong>.</p>
                  <p style="font-size: 16px; line-height: 1.6; color: #333;">Acesse o sistema SPA e navegue até a aba <b style="color: #004543;">"Histórico Acadêmico"</b> para conferir seu desempenho e acessar o gabarito detalhado.</p>
                  <hr style="border: 0; border-top: 1px solid #add6d5; margin: 30px 0;" />
                  <p style="font-size: 13px; color: #666; text-align: center;">Atenciosamente,<br/><strong>Equipe Acadêmica</strong></p>
                </div>
              </div>
            `
          }
        });
      }

      mostrarAviso("✅ Concluído", "Protocolo Homologado e E-mail enviado com Sucesso ao aluno!");
      buscarDados();
    } catch (error) {
      mostrarAviso("Erro de Conexão", "Erro ao homologar a nota: " + error.message);
    }
    setCarregando(false);
  };

  const pedirIndeferimento = (recurso) => {
    setModalPrompt({
      titulo: "❌ Indeferir Recurso",
      mensagem: "Digite a justificativa para o INDEFERIMENTO do recurso.\nO aluno receberá este texto no seu Histórico Acadêmico.",
      valor: "",
      acaoConfirmar: async (justificativa) => {
        if (!justificativa.trim()) {
          mostrarAviso("Campo Obrigatório", "A justificativa não pode estar vazia.");
          return;
        }
        setModalPrompt(null);
        setCarregando(true);
        try {
          await updateDoc(doc(db, "recursos", recurso.id), {
            status: 'indeferido', respostaProfessor: justificativa, dataJulgamento: new Date()
          });
          mostrarAviso("✅ Sucesso", "Recurso indeferido e aluno notificado.");
          buscarDados();
        } catch (error) {
          mostrarAviso("Erro", "Erro ao julgar recurso: " + error.message);
        }
        setCarregando(false);
      }
    });
  };

  const pedirDeferimento = (recurso) => {
    setDialogoConfirmacao({
      titulo: "✅ Deferir Recurso",
      mensagem: "Ao DEFERIR o recurso, o sistema abrirá o Modo de Retificação para você alterar o gabarito da questão apontada.\n\nDeseja continuar?",
      textoConfirmar: "Sim, Abrir Retificação",
      acao: async () => {
        setDialogoConfirmacao(null);
        setCarregando(true);
        try {
          await updateDoc(doc(db, "recursos", recurso.id), { status: 'deferido', dataJulgamento: new Date() });
          setProvaSendoEditada(JSON.parse(JSON.stringify(provas[recurso.provaId])));
          setModoRetificacao(true);
          buscarDados(); 
        } catch (error) {
          mostrarAviso("Erro", "Erro ao julgar recurso: " + error.message);
        }
        setCarregando(false);
      }
    });
  };

  const aplicarRetificacaoEmMassa = async () => {
    setDialogoConfirmacao({
      titulo: "⚠️ Retificação em Massa",
      mensagem: "ATENÇÃO: Isso alterará o gabarito oficial da prova e RECALCULARÁ as notas de TODOS os alunos automaticamente.\n\nTem certeza que deseja aplicar essas mudanças?",
      textoConfirmar: "Sim, Salvar e Recalcular",
      acao: async () => {
        setDialogoConfirmacao(null);
        setCarregando(true);
        try {
          const provaRef = doc(db, "provas", provaSendoEditada.id);
          await updateDoc(provaRef, { perguntas: provaSendoEditada.perguntas });

          const q = query(collection(db, "tentativas"), where("provaId", "==", provaSendoEditada.id));
          const tentativasSnap = await getDocs(q);
          
          const batch = writeBatch(db); 
          
          tentativasSnap.docs.forEach(d => {
            const tentativa = d.data();
            let novosAcertos = 0;
            let totalObjetivas = 0;

            provaSendoEditada.perguntas.forEach((p, idx) => {
              if (p.tipo !== 'discursiva') {
                totalObjetivas++;
                const respostaAluno = tentativa.respostas[idx];
                if (p.anulada || respostaAluno === p.correta) novosAcertos++;
              }
            });

            const notaObjetiva = totalObjetivas > 0 ? parseFloat(((novosAcertos / totalObjetivas) * 10).toFixed(1)) : 0;
            
            const tentRef = doc(db, "tentativas", d.id);
            batch.update(tentRef, { nota: notaObjetiva });
          });

          await batch.commit();
          mostrarAviso("✅ Sucesso", "Retificação concluída! Todas as notas foram atualizadas com sucesso no banco de dados.");
          setModoRetificacao(false);
          setExameEmConsulta(null);
          buscarDados();
        } catch (error) { 
          mostrarAviso("Erro", "Erro ao processar retificação: " + error.message); 
        }
        setCarregando(false);
      }
    });
  };

  const alternarAnulacao = (idx) => {
    const novaProva = { ...provaSendoEditada };
    novaProva.perguntas[idx].anulada = !novaProva.perguntas[idx].anulada;
    setProvaSendoEditada(novaProva);
  };

  const mudarGabarito = (qIdx, oIdx) => {
    const novaProva = { ...provaSendoEditada };
    novaProva.perguntas[qIdx].correta = oIdx;
    novaProva.perguntas[qIdx].anulada = false; 
    setProvaSendoEditada(novaProva);
  };

  const termo = filtroBusca.toLowerCase().trim();
  const resultadosFiltrados = termo.length > 0 
    ? historicoCompleto.filter(t => 
        alunos[t.alunoId]?.nome?.toLowerCase().includes(termo) ||
        alunos[t.alunoId]?.matricula?.toLowerCase().includes(termo) ||
        provas[t.provaId]?.materia?.toLowerCase().includes(termo) ||
        provas[t.provaId]?.titulo?.toLowerCase().includes(termo)
      )
    : historicoCompleto;
  
  const buscaAgrupada = resultadosFiltrados.reduce((acc, item) => {
    if (!acc[item.periodo]) acc[item.periodo] = [];
    acc[item.periodo].push(item);
    return acc;
  }, {});

  if (carregando) return (
    <div className="painel-page-wrapper">
      <div className="painel-container"><p style={{color: 'var(--theme-cyan)', fontWeight: 'bold', textAlign: 'center', marginTop: '50px'}}>Sincronizando Auditoria Docente...</p></div>
    </div>
  );
  // 🟢 NOVA TELA DE BLOQUEIO MOBILE PARA DOCENTES
  if (isMobile) {
    return (
      <div className="bloqueio-mobile">
        <div className="bloqueio-content">
          <div className="logo-circle">SPA</div>
          <h2 style={{ color: 'var(--theme-dark)' }}>Acesso Restrito</h2>
          <p style={{ color: '#475569', fontSize: '15px', lineHeight: '1.6' }}>
            O Painel de Correção e Auditoria exige uma tela maior para a visualização correta de gabaritos, redações e recursos. Por favor, <strong>acesse através de um computador (Desktop ou Notebook)</strong>.
          </p>
          <span className="badge-desktop">💻 Utilize um Computador</span>
        </div>
      </div>
    );
  }

  return (
    <div className="painel-page-wrapper">
      
      {/* 🟢 NOSSO NOVO COMPONENTE DO MANUAL AQUI */}
      {mostrarModalAjuda && <ManualDocenteModal onClose={() => setMostrarModalAjuda(false)} />}
      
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

      {/* 🟢 MODAL PROMPT (COM CAIXA DE TEXTO) */}
      {modalPrompt && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, backdropFilter: 'blur(3px)' }}>
          <div style={{ background: 'white', padding: '30px', borderRadius: '15px', maxWidth: '500px', width: '90%', textAlign: 'center', boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
            <h2 style={{ color: 'var(--theme-dark)', marginTop: 0, fontSize: '22px' }}>{modalPrompt.titulo}</h2>
            <p style={{ color: '#555', fontSize: '16px', lineHeight: '1.5', margin: '20px 0', whiteSpace: 'pre-line' }}>{modalPrompt.mensagem}</p>
            <textarea
              rows="4"
              style={{ width: '100%', padding: '15px', borderRadius: '8px', border: '2px solid var(--theme-opt-border)', marginBottom: '20px', fontSize: '15px', resize: 'vertical', outline: 'none' }}
              value={modalPrompt.valor}
              onChange={(e) => setModalPrompt({...modalPrompt, valor: e.target.value})}
              placeholder="Digite a justificativa aqui..."
            />
            <div style={{ display: 'flex', gap: '15px', justifyContent: 'center' }}>
              <button onClick={() => setModalPrompt(null)} style={{ padding: '12px 24px', background: '#e2e8f0', color: '#475569', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Cancelar</button>
              <button onClick={() => modalPrompt.acaoConfirmar(modalPrompt.valor)} style={{ padding: '12px 24px', background: 'var(--theme-red)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Confirmar Indeferimento</button>
            </div>
          </div>
        </div>
      )}

      <div className="painel-container">
        
        {/* ======================================================== */}
        {/* MODO DE CONSULTA DE PROVA / RETIFICAÇÃO DE GABARITO      */}
        {/* ======================================================== */}
        {exameEmConsulta && !modoRetificacao ? (
          <div className="painel-card" style={{ animation: 'fadeIn 0.3s' }}>
            <header className="painel-review-header">
              <div>
                <h3 style={{ margin: 0, color: 'var(--theme-dark)', fontSize: '24px', fontWeight: '900' }}>
                  🔍 Consulta: {alunos[exameEmConsulta.alunoId]?.nome}
                </h3>
                <p style={{ margin: '5px 0 0 0', fontSize: '15px', color: 'var(--theme-dark)', fontWeight: 'bold' }}>
                  {provas[exameEmConsulta.provaId]?.titulo}
                </p>
              </div>
              <div style={{display: 'flex', gap: '10px'}}>
                <button 
                  onClick={() => {
                    setProvaSendoEditada(JSON.parse(JSON.stringify(provas[exameEmConsulta.provaId])));
                    setModoRetificacao(true);
                  }} 
                  className="painel-btn-homologar" 
                  style={{background: 'var(--theme-orange)'}}
                >
                  ⚙️ Retificar Gabarito
                </button>
                <button onClick={() => setExameEmConsulta(null)} className="painel-btn-voltar">Voltar</button>
              </div>
            </header>
            
            {provas[exameEmConsulta.provaId]?.perguntas.map((p, i) => (
              <div key={i} className="painel-review-question">
                <p style={{ color: 'var(--theme-dark)', fontWeight: '900', fontSize: '16px', marginBottom: '15px' }}>
                  Item {i+1}: {p.enunciado}
                  {p.anulada && <span style={{color: 'var(--theme-red)', marginLeft: '10px'}}>[ ANULADA ]</span>}
                </p>
                
                {p.tipo !== 'discursiva' ? (
                  p.opcoes?.map((opt, oi) => {
                    const marcada = exameEmConsulta.respostas[i] === oi;
                    const correta = p.correta === oi;
                    const optClass = correta ? 'option-correct' : marcada ? 'option-marked' : 'option-default';

                    return (
                      <div key={oi} className={`painel-review-option ${optClass}`}>
                        <span style={{ color: correta || marcada ? 'var(--theme-dark)' : 'var(--theme-text-dark)' }}>{opt}</span>
                        <span style={{ fontSize: '11px', fontWeight: '900', color: 'var(--theme-dark)' }}>
                          {marcada && " [ RESPOSTA DO ALUNO ] "}
                          {correta && !p.anulada && " [ GABARITO ✅ ] "}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    <div className="painel-review-option option-marked" style={{ padding: '20px', backgroundColor: 'var(--theme-opt-bg)', border: '2px solid var(--theme-opt-border)' }}>
                      <strong style={{color: 'var(--theme-teal)', display: 'block', marginBottom: '10px'}}>📝 Resposta Dissertativa do Aluno:</strong>
                      <p style={{ margin: 0, color: 'var(--theme-dark)', whiteSpace: 'pre-wrap', fontStyle: 'italic', fontWeight: 'bold' }}>
                        {exameEmConsulta.respostas[i] ? `"${exameEmConsulta.respostas[i]}"` : <span style={{color: 'var(--theme-red)'}}>O aluno deixou esta questão em branco.</span>}
                      </p>
                    </div>

                    {p.gabaritoEsperado && (
                      <div style={{ padding: '20px', backgroundColor: 'rgba(0, 223, 211, 0.1)', borderRadius: '10px', border: '2px dashed var(--theme-teal)' }}>
                        <strong style={{color: 'var(--theme-dark)', fontSize: '15px', display: 'block', marginBottom: '10px'}}>🎯 Padrão de Resposta Esperado (Gabarito):</strong>
                        <p style={{ margin: '0', color: 'var(--theme-text-dark)', fontSize: '14px', whiteSpace: 'pre-wrap', fontWeight: 'bold' }}>{p.gabaritoEsperado}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            <button onClick={() => setExameEmConsulta(null)} className="painel-btn-block">Fechar Consulta e Voltar</button>
          </div>

        ) : modoRetificacao ? (
          
          <div className="painel-card" style={{ border: '2px solid var(--theme-orange)' }}>
            <header className="painel-review-header">
              <div>
                <h2 style={{color: 'var(--theme-dark)', margin: 0}}>🛠️ Modo de Retificação</h2>
                <p style={{margin: '5px 0 0 0', fontWeight: 'bold'}}>Altere o gabarito ou anule questões. O sistema recalculará tudo ao salvar.</p>
              </div>
              <button onClick={() => setModoRetificacao(false)} className="painel-btn-voltar">Cancelar</button>
            </header>

            {provaSendoEditada.perguntas.map((p, i) => (
              <div key={i} className={`painel-review-question ${p.anulada ? 'anulada' : ''}`} style={{borderLeft: p.anulada ? '8px solid var(--theme-red)' : ''}}>
                <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '15px', alignItems: 'flex-start'}}>
                   <strong style={{color: p.anulada ? 'var(--theme-red)' : 'var(--theme-dark)'}}>
                     Questão {i+1}: {p.enunciado}
                   </strong>
                   <button 
                     onClick={() => alternarAnulacao(i)} 
                     className="painel-btn-voltar" 
                     style={{color: p.anulada ? 'white' : 'var(--theme-red)', background: p.anulada ? 'var(--theme-red)' : 'transparent', border: `2px solid var(--theme-red)`}}
                   >
                     {p.anulada ? 'Desfazer Anulação' : 'Anular Questão'}
                   </button>
                </div>
                
                {p.tipo !== 'discursiva' ? (
                  p.opcoes?.map((opt, oi) => (
                    <label key={oi} className={`painel-review-option ${p.correta === oi ? 'option-correct' : 'option-default'}`} style={{cursor: 'pointer'}}>
                      <input type="radio" name={`correta-${i}`} checked={p.correta === oi} onChange={() => mudarGabarito(i, oi)} style={{accentColor: 'var(--theme-dark)'}}/>
                      <span style={{marginLeft: '10px'}}>{opt}</span>
                      {p.correta === oi && !p.anulada && <span style={{fontSize: '11px', fontWeight: '900', color: 'var(--theme-dark)'}}> [ NOVO GABARITO ]</span>}
                    </label>
                  ))
                ) : (
                  <div className="painel-review-option" style={{ padding: '15px', color: 'var(--theme-text-dark)', fontStyle: 'italic', backgroundColor: '#f3f4f6' }}>
                    📝 Questão discursiva (Correção manual do professor). Não há gabarito automático para alterar.
                  </div>
                )}
              </div>
            ))}
            
            <button onClick={aplicarRetificacaoEmMassa} className="painel-btn-block" style={{background: 'var(--theme-orange)'}}>
              🚀 Salvar Alterações e Recalcular Notas
            </button>
          </div>

        ) : (
          
          <>
            <header className="painel-header">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <div>
                  <h2>⚖️ Auditoria de Resultados e Recursos</h2>
                  <p style={{color: '#cbd5e1', fontSize: '15px', margin: '5px 0 0 0'}}>Gerencie avaliações pendentes e responda a solicitações dos alunos.</p>
                </div>
                <button type="button" onClick={() => setMostrarModalAjuda(true)} style={{ backgroundColor: 'var(--theme-teal)', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
                  ❓ Ajuda
                </button>
              </div>
            </header>

            {/* ======================================================== */}
            {/* 1. SEÇÃO DE RECURSOS PENDENTES                           */}
            {/* ======================================================== */}
            {recursosPendentes.length > 0 && (
              <section style={{ marginBottom: '50px' }}>
                <h3 style={{ color: 'var(--theme-orange)', marginBottom: '20px', fontSize: '20px', fontWeight: '900', borderBottom: '2px solid var(--theme-orange)', paddingBottom: '10px' }}>
                  🚨 Recursos Acadêmicos Pendentes ({recursosPendentes.length})
                </h3>
                
                <div style={{ display: 'grid', gap: '20px' }}>
                  {recursosPendentes.map(rec => (
                    <div key={rec.id} style={{ background: 'white', borderRadius: '12px', border: '1px solid var(--theme-opt-border)', borderLeft: '8px solid var(--theme-orange)', padding: '25px', display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: '20px', boxShadow: '0 4px 6px rgba(0,0,0,0.02)', alignItems: 'flex-start' }}>
                      
                      <div style={{ flex: 1 }}>
                        <span style={{ background: '#ffedd5', color: '#ea580c', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase' }}>Solicitação de Revisão</span>
                        
                        <div style={{ marginTop: '12px', marginBottom: '15px' }}>
                          <h4 style={{ margin: '0 0 5px 0', color: 'var(--theme-dark)', fontSize: '20px', fontWeight: '900' }}>{alunos[rec.alunoId]?.nome}</h4>
                          <span style={{ fontSize: '14px', color: 'var(--theme-teal)', fontWeight: 'bold' }}>{provas[rec.provaId]?.materia} - {provas[rec.provaId]?.titulo}</span>
                        </div>
                        
                        <div style={{ background: 'var(--theme-opt-bg)', padding: '15px', borderRadius: '8px', border: '1px solid var(--theme-opt-border)' }}>
                          <div style={{ fontSize: '14px', color: 'var(--theme-dark)', marginBottom: '12px', lineHeight: '1.5' }}>
                            <strong>Questão Contestada (Item {rec.questaoIndex + 1}):</strong> {rec.enunciado.substring(0, 150)}...
                          </div>
                          <div style={{ background: 'white', padding: '12px', borderRadius: '6px', borderLeft: '4px solid var(--theme-teal)' }}>
                            <strong style={{ fontSize: '11px', color: 'var(--theme-teal)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>Justificativa do Discente:</strong>
                            <span style={{ fontSize: '15px', fontStyle: 'italic', color: '#475569' }}>"{rec.justificativa}"</span>
                          </div>
                        </div>
                      </div>
                      
                      <div style={{ display: 'flex', flexDirection: isMobile ? 'row' : 'column', gap: '10px', width: isMobile ? '100%' : '180px' }}>
                        <button onClick={() => pedirDeferimento(rec)} style={{ background: 'var(--theme-teal)', color: 'white', border: 'none', padding: '12px 15px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', flex: 1, transition: 'background 0.3s' }} onMouseEnter={e => e.target.style.background = 'var(--theme-dark)'} onMouseLeave={e => e.target.style.background = 'var(--theme-teal)'}>
                          ✅ Deferir (Retificar)
                        </button>
                        <button onClick={() => pedirIndeferimento(rec)} style={{ background: 'white', color: '#ef4444', border: '2px solid #ef4444', padding: '12px 15px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', flex: 1, transition: 'all 0.3s' }} onMouseEnter={e => {e.target.style.background = '#fef2f2'}} onMouseLeave={e => {e.target.style.background = 'white'}}>
                          ❌ Indeferir
                        </button>
                      </div>

                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ======================================================== */}
            {/* 2. SEÇÃO DE PENDÊNCIAS (ESQUEMA DE ACORDEÕES PADRÃO)     */}
            {/* ======================================================== */}
            <section style={{ marginBottom: '50px' }}>
              <h3 style={{ color: 'white', marginBottom: '20px', fontSize: '20px', fontWeight: '900', borderBottom: '2px solid rgba(255,255,255,0.2)', paddingBottom: '10px' }}>
                📄 Protocolos Aguardando Homologação
              </h3>
              
              {Object.keys(pendenciasPorPeriodo).length === 0 ? (
                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '40px', borderRadius: '15px', textAlign: 'center', border: '2px dashed rgba(255,255,255,0.2)' }}>
                  <span style={{ fontSize: '40px', display: 'block', marginBottom: '10px' }}>🎉</span>
                  <p style={{ color: 'white', fontWeight: 'bold', fontSize: '18px', margin: 0 }}>Excelente! Todos os protocolos já foram corrigidos e homologados.</p>
                </div>
              ) : (
                Object.keys(pendenciasPorPeriodo).sort().reverse().map(per => (
                  <div key={per} style={{ marginBottom: '25px' }}>
                    
                    {/* 🟢 ACORDEÃO (IDÊNTICO AO PROFESSOR.JSX) */}
                    <div onClick={() => setPeriodosAbertos(prev => ({ ...prev, [per]: !prev[per] }))} style={{backgroundColor: 'var(--theme-dark)', color: 'var(--theme-cyan)', padding: '12px 20px', borderRadius: '8px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', marginBottom: '15px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)'}}>
                      <span style={{ fontWeight: 'bold' }}>🗓️ Pendências: {per} ({pendenciasPorPeriodo[per].length})</span>
                      <span>{periodosAbertos[per] ? '▲' : '▼'}</span>
                    </div>

                    {periodosAbertos[per] && (
                      <div style={{ display: 'grid', gap: '15px' }}>
                        {pendenciasPorPeriodo[per].map(t => {
                          const provaRef = provas[t.provaId];
                          const temDiscursiva = provaRef?.perguntas?.some(p => p.tipo === 'discursiva');
                          const notaSugerida = Number(t.nota || 0).toFixed(1);

                          const notaAtual = notasTemporarias[t.id] !== undefined 
                            ? notasTemporarias[t.id] 
                            : (temDiscursiva ? '' : notaSugerida);

                          return (
                            <div key={t.id} style={{ background: 'white', borderRadius: '12px', border: '1px solid var(--theme-opt-border)', borderLeft: '6px solid var(--theme-cyan)', padding: '20px', display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: '20px', justifyContent: 'space-between', alignItems: isMobile ? 'stretch' : 'center', boxShadow: '0 4px 6px rgba(0,0,0,0.02)' }}>
                              
                              <div style={{ flex: 1, cursor: 'pointer' }} onClick={() => setExameEmConsulta(t)}>
                                <span style={{ background: '#e0f2fe', color: '#0284c7', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase' }}>Fila de Correção</span>
                                <h4 style={{ margin: '8px 0 5px 0', color: 'var(--theme-dark)', fontSize: '18px', fontWeight: '900' }}>{alunos[t.alunoId]?.nome}</h4>
                                <p style={{ margin: 0, fontSize: '14px', color: '#64748b', fontWeight: 'bold' }}>
                                  RA: {alunos[t.alunoId]?.matricula} | {provaRef?.materia}
                                </p>
                                <span style={{ display: 'inline-block', marginTop: '10px', fontSize: '12px', color: 'var(--theme-teal)', fontWeight: 'bold', borderBottom: '1px dashed var(--theme-teal)', paddingBottom: '2px' }}>
                                  👉 Clique no card para ler a prova completa
                                </span>
                              </div>

                              <div style={{ background: 'var(--theme-opt-bg)', padding: '15px', borderRadius: '10px', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', minWidth: '220px' }}>
                                
                                <div style={{ marginBottom: '10px', textAlign: 'right' }}>
                                  {temDiscursiva ? (
                                    <span style={{ fontSize: '13px', color: '#ea580c', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '5px' }}>⚠️ Requer Correção Manual</span>
                                  ) : (
                                    <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 'bold' }}>Sugestão (Objetiva): <strong style={{fontSize: '16px', color: 'var(--theme-dark)'}}>{notaSugerida}</strong></span>
                                  )}
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
                                  <label style={{ fontSize: '14px', fontWeight: '900', color: 'var(--theme-dark)' }}>Nota Final:</label>
                                  <input 
                                    type="number" min="0" max="10" step="0.1"
                                    value={notaAtual}
                                    onChange={(e) => handleNotaChange(t.id, e.target.value)}
                                    style={{ width: '80px', padding: '8px', borderRadius: '8px', border: '2px solid var(--theme-teal)', fontSize: '18px', fontWeight: 'bold', textAlign: 'center', color: 'var(--theme-dark)' }}
                                  />
                                </div>

                                <button onClick={(e) => homologarNota(e, t, notaAtual)} style={{ background: 'var(--theme-dark)', color: 'white', border: 'none', padding: '10px 15px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', width: '100%', transition: 'background 0.3s' }} onMouseEnter={e => e.target.style.background = 'var(--theme-teal)'} onMouseLeave={e => e.target.style.background = 'var(--theme-dark)'}>
                                  Homologar Protocolo ✅
                                </button>
                              </div>

                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))
              )}
            </section>

            <hr style={{ border: '0', borderTop: '2px dashed rgba(255,255,255,0.2)', margin: '50px 0' }} />

            {/* ======================================================== */}
            {/* 3. SEÇÃO DE HISTÓRICO (ACORDEÕES + TABELA)               */}
            {/* ======================================================== */}
            <section>
              
              {/* 🟢 BARRA DE PESQUISA (IDÊNTICA AO PROFESSOR.JSX) */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '15px', marginBottom: '25px' }}>
                <h3 style={{ color: 'white', fontSize: '20px', fontWeight: '900', margin: 0 }}>
                  🔎 Histórico e Auditoria Geral
                </h3>
                
                <div style={{ flex: '1', minWidth: '250px', maxWidth: '400px' }}>
                  <input 
                    type="text" 
                    placeholder="🔍 Buscar por Aluno, RA ou Matéria..." 
                    value={filtroBusca} 
                    onChange={(e) => setFiltroBusca(e.target.value)} 
                    style={{ width: '100%', padding: '10px 15px', borderRadius: '8px', border: '1px solid var(--theme-opt-border)', outline: 'none' }}
                  />
                </div>
              </div>

              {Object.keys(buscaAgrupada).length === 0 ? (
                <p style={{ color: 'rgba(255,255,255,0.7)', textAlign: 'center' }}>Nenhum registro encontrado na auditoria.</p>
              ) : (
                Object.keys(buscaAgrupada).sort().reverse().map(per => (
                  <div key={per} style={{ marginBottom: '25px' }}>
                    
                    {/* 🟢 ACORDEÃO (IDÊNTICO AO PROFESSOR.JSX) */}
                    <div onClick={() => setPeriodosHistoricoAbertos(prev => ({ ...prev, [per]: !prev[per] }))} style={{backgroundColor: 'var(--theme-dark)', color: 'var(--theme-cyan)', padding: '12px 20px', borderRadius: '8px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', marginBottom: '15px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)'}}>
                      <span style={{ fontWeight: 'bold' }}>🗓️ {per}</span>
                      <span>{periodosHistoricoAbertos[per] ? '▲' : '▼'}</span>
                    </div>
                    
                    {/* 🟢 A NOSSA NOVA TABELA (GUARDADA DENTRO DA SANFONA) */}
                    {periodosHistoricoAbertos[per] && (
                      <div style={{ overflowX: 'auto', background: 'white', borderRadius: '12px', border: '1px solid var(--theme-opt-border)', boxShadow: '0 4px 6px rgba(0,0,0,0.02)' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '700px' }}>
                          <thead style={{ background: 'var(--theme-opt-bg)', borderBottom: '2px solid var(--theme-opt-border)' }}>
                            <tr>
                              <th style={{ padding: '15px 20px', color: '#64748b', fontSize: '12px', textTransform: 'uppercase' }}>Aluno</th>
                              <th style={{ padding: '15px 20px', color: '#64748b', fontSize: '12px', textTransform: 'uppercase' }}>RA (Matrícula)</th>
                              <th style={{ padding: '15px 20px', color: '#64748b', fontSize: '12px', textTransform: 'uppercase' }}>Disciplina / Avaliação</th>
                              <th style={{ padding: '15px 20px', color: '#64748b', fontSize: '12px', textTransform: 'uppercase' }}>Status</th>
                              <th style={{ padding: '15px 20px', color: '#64748b', fontSize: '12px', textTransform: 'uppercase', textAlign: 'center' }}>Nota Final</th>
                            </tr>
                          </thead>
                          <tbody>
                            {buscaAgrupada[per].map(r => (
                              <tr 
                                key={r.id} 
                                onClick={() => setExameEmConsulta(r)} 
                                style={{ borderBottom: '1px solid #f1f5f9', cursor: 'pointer', transition: 'background 0.2s' }} 
                                onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'} 
                                onMouseLeave={e => e.currentTarget.style.background = 'white'}
                              >
                                <td style={{ padding: '15px 20px', fontWeight: 'bold', color: 'var(--theme-dark)' }}>
                                  {alunos[r.alunoId]?.nome}
                                </td>
                                <td style={{ padding: '15px 20px', color: '#475569', fontFamily: 'monospace' }}>
                                  {alunos[r.alunoId]?.matricula}
                                </td>
                                <td style={{ padding: '15px 20px' }}>
                                  <div style={{ fontWeight: 'bold', color: 'var(--theme-teal)' }}>{provas[r.provaId]?.materia}</div>
                                  <div style={{ fontSize: '12px', color: '#64748b' }}>{provas[r.provaId]?.titulo}</div>
                                </td>
                                <td style={{ padding: '15px 20px' }}>
                                  {r.liberada
                                    ? <span style={{ background: '#dcfce7', color: '#16a34a', padding: '4px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: 'bold' }}>Homologada</span>
                                    : <span style={{ background: '#fef3c7', color: '#ea580c', padding: '4px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: 'bold' }}>Pendente</span>}
                                </td>
                                <td style={{ padding: '15px 20px', textAlign: 'center', fontWeight: '900', fontSize: '18px', color: r.liberada ? 'var(--theme-dark)' : '#cbd5e1' }}>
                                  {r.liberada ? Number(r.nota).toFixed(1) : '--'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                  </div>
                ))
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
};

export default PainelCorrecao;