import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase-config';
import { collection, getDocs, doc, getDoc, query, where, addDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import './HistoricoAcademico.css'; 

// 🟢 INTELIGÊNCIA DE CALENDÁRIO ACADÊMICO (Também replicada aqui)
const obterPeriodoAtual = () => {
  const data = new Date();
  const ano = data.getFullYear();
  const semestre = data.getMonth() < 6 ? '1º Semestre' : '2º Semestre';
  return `${ano} - ${semestre}`;
};

const HistoricoAcademico = () => {
  const [mensagemAlerta, setMensagemAlerta] = useState(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkDevice = () => {
      const mobile = window.innerWidth <= 1024 || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      setIsMobile(mobile);
    };
    checkDevice();
    window.addEventListener('resize', checkDevice);
    return () => window.removeEventListener('resize', checkDevice);
  }, []);

  const [historicoPorPeriodo, setHistoricoPorPeriodo] = useState({});
  const [exameEmConsulta, setExameEmConsulta] = useState(null);
  const [carregando, setCarregando] = useState(true);
  
  // 🟢 ESTADO DO ACCORDION (Sanfona)
  const [periodosAbertos, setPeriodosAbertos] = useState({});
  
  const [lendoIndex, setLendoIndex] = useState(null);

  const [modalRecurso, setModalRecurso] = useState({ aberto: false, questaoIndex: null, p: null });
  const [textoRecurso, setTextoRecurso] = useState('');
  const [enviandoRecurso, setEnviandoRecurso] = useState(false);
  const [recursosAluno, setRecursosAluno] = useState({}); 

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) sincronizarRegistros(user.uid);
      else setCarregando(false);
    });
    return () => unsubscribe();
  }, []);

  const sincronizarRegistros = async (uidEstudante) => {
    try {
      const qRecursos = query(collection(db, "recursos"), where("alunoId", "==", uidEstudante));
      const recSnap = await getDocs(qRecursos);
      const mapRecursos = {};
      recSnap.docs.forEach(d => {
        const r = d.data();
        const chave = `${r.provaId}_${r.questaoIndex}`;
        mapRecursos[chave] = { id: d.id, ...r };
      });
      setRecursosAluno(mapRecursos);

      const q = query(collection(db, "tentativas"), where("alunoId", "==", uidEstudante));
      const tentativasSnap = await getDocs(q);
      const listaBruta = [];

      for (const d of tentativasSnap.docs) {
        const tentativa = d.data();
        if (!tentativa.finalizada) continue;

        const provaRef = doc(db, "provas", tentativa.provaId);
        const provaSnap = await getDoc(provaRef);
        const dadosProva = provaSnap.exists() ? provaSnap.data() : {};

        const periodo = dadosProva.semestre || "Período Antigo";

        listaBruta.push({
          id: d.id, 
          provaId: tentativa.provaId, 
          modulo: dadosProva.titulo || "Avaliação", 
          disciplina: dadosProva.materia || "Unidade Curricular",
          pontuacao: tentativa.nota, 
          liberada: tentativa.liberada, 
          periodo: periodo,
          perguntas: dadosProva.perguntas || [], 
          respostasEstudante: tentativa.respostas || {}
        });
      }

      const agrupado = listaBruta.reduce((acc, item) => {
        if (!acc[item.periodo]) acc[item.periodo] = [];
        acc[item.periodo].push(item);
        return acc;
      }, {});

      setHistoricoPorPeriodo(agrupado);

      // 🟢 LÓGICA DE AUTO-EXPANSÃO DO SEMESTRE ATUAL NO HISTÓRICO
      const periodoCalendario = obterPeriodoAtual();
      const periodosCadastrados = Object.keys(agrupado).sort().reverse();
      
      let periodoParaAbrir = null;
      if (periodosCadastrados.includes(periodoCalendario)) {
        periodoParaAbrir = periodoCalendario;
      } else if (periodosCadastrados.length > 0) {
        periodoParaAbrir = periodosCadastrados[0];
      }

      if (periodoParaAbrir) {
        setPeriodosAbertos({ [periodoParaAbrir]: true });
      }

    } catch (error) { console.error(error); }
    setCarregando(false);
  };

  const alternarPeriodo = (periodo) => setPeriodosAbertos(prev => ({ ...prev, [periodo]: !prev[periodo] }));

  const gerenciarAudio = (pergunta, index) => {
    if (lendoIndex === index) { window.speechSynthesis.cancel(); setLendoIndex(null); return; }
    window.speechSynthesis.cancel(); setLendoIndex(index);

    let texto = `Item número ${index + 1}. , Enunciado: ${pergunta.enunciado}. , `;
    
    if (pergunta.tipo !== 'discursiva') {
      texto += `Opções de resposta: `;
      const marcada = exameEmConsulta.respostasEstudante[index];
      const correta = pergunta.correta;

      pergunta.opcoes.forEach((opcao, oIndex) => {
        let infoExtra = "";
        if (oIndex === marcada) infoExtra = ", [pause] Sua resposta foi esta opção. , ";
        if (oIndex === correta) infoExtra = ", [pause] O gabarito oficial é esta opção. , ";
        if (oIndex === marcada && oIndex === correta) infoExtra = ", [pause] Você acertou ao marcar esta opção. , ";
        texto += `Opção ${oIndex + 1}: ${opcao} ${infoExtra}. [pause] `;
      });
    } else {
      const respostaAluno = exameEmConsulta.respostasEstudante[index] || "Você deixou esta questão em branco.";
      texto += `Sua resposta discursiva foi: ${respostaAluno}. `;
      if (pergunta.gabaritoEsperado) {
        texto += `O padrão de resposta esperado pelo professor era: ${pergunta.gabaritoEsperado}.`;
      }
    }

    const utterance = new SpeechSynthesisUtterance(texto.replace(/\[pause\]/g, ","));
    utterance.lang = 'pt-BR'; utterance.rate = 0.9; utterance.onend = () => setLendoIndex(null);
    window.speechSynthesis.speak(utterance);
  };

  const fecharConsulta = () => { window.speechSynthesis.cancel(); setLendoIndex(null); setExameEmConsulta(null); };

  const enviarRecurso = async () => {
    if (!textoRecurso.trim()) return setMensagemAlerta("Por favor, digite a sua justificativa fundamentada.");
    setEnviandoRecurso(true);
    
    try {
      const novoRecurso = {
        alunoId: auth.currentUser.uid,
        provaId: exameEmConsulta.provaId,
        tentativaId: exameEmConsulta.id,
        questaoIndex: modalRecurso.questaoIndex,
        enunciado: modalRecurso.p.enunciado,
        justificativa: textoRecurso,
        status: 'pendente',
        dataCriacao: new Date()
      };

      await addDoc(collection(db, "recursos"), novoRecurso);
      
      setRecursosAluno(prev => ({
        ...prev,
        [`${exameEmConsulta.provaId}_${modalRecurso.questaoIndex}`]: novoRecurso
      }));

      setMensagemAlerta("Recurso protocolado com sucesso! O professor será notificado.");
      setModalRecurso({ aberto: false, questaoIndex: null, p: null });
      setTextoRecurso('');
    } catch (error) {
      setMensagemAlerta("Erro ao protocolar recurso: " + error.message);
    }
    setEnviandoRecurso(false);
  };

  if (carregando) return (
    <div className="hist-page-wrapper">
      <div className="hist-container">
        <p style={{textAlign: 'center', color: 'var(--theme-cyan)', fontWeight: 'bold', marginTop: '50px'}}>
          Carregando Histórico...
        </p>
      </div>
    </div>
  );

  return (
    <div className="hist-page-wrapper">
      <div className="hist-container">
        
        {mensagemAlerta && (
          <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999 }}>
            <div style={{ background: 'white', padding: '30px', borderRadius: '15px', maxWidth: '400px', textAlign: 'center', borderTop: '5px solid #f59e0b', boxShadow: '0 10px 25px rgba(0,0,0,0.5)' }}>
              <h2 style={{ color: 'var(--theme-dark)', marginTop: 0 }}>Aviso do Sistema</h2>
              <p style={{ color: '#555', fontSize: '16px', margin: '20px 0', fontWeight: 'bold', whiteSpace: 'pre-wrap' }}>
                {mensagemAlerta}
              </p>
              <button 
                onClick={() => setMensagemAlerta(null)} 
                style={{ padding: '10px 30px', background: 'var(--theme-teal)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '15px' }}
              >
                OK, Entendi
              </button>
            </div>
          </div>
        )}

        {modalRecurso.aberto && (
          <div className="modal-overlay">
            <div className="modal-box">
              <h3 className="modal-title">⚖️ Protocolar Recurso</h3>
              <p style={{color: 'var(--theme-dark)', fontSize: '14px', marginBottom: '15px'}}>
                <strong>Questão {modalRecurso.questaoIndex + 1}:</strong> {modalRecurso.p?.enunciado.substring(0, 80)}...
              </p>
              <textarea 
                className="modal-textarea" 
                rows="5" 
                placeholder="Fundamente seu recurso. Cite a literatura base (livro, capítulo, página) que comprove a inconsistência do gabarito..."
                value={textoRecurso}
                onChange={(e) => setTextoRecurso(e.target.value)}
              />
              <div className="modal-btn-group">
                <button onClick={() => setModalRecurso({aberto: false, questaoIndex: null, p: null})} className="modal-btn-cancel" disabled={enviandoRecurso}>
                  Cancelar
                </button>
                <button onClick={enviarRecurso} className="modal-btn-submit" disabled={enviandoRecurso}>
                  {enviandoRecurso ? 'Enviando...' : 'Enviar Protocolo'}
                </button>
              </div>
            </div>
          </div>
        )}

        {exameEmConsulta ? (
          <div className="hist-card" style={{ animation: 'fadeIn 0.3s' }}>
            <header className="hist-review-header" style={{ marginTop: '25px' }}>
              <div>
                <h2 style={{ margin: 0, color: 'var(--theme-dark)', fontSize: '24px', fontWeight: '900' }}>
                  🔍 Revisão: {exameEmConsulta.modulo}
                </h2>
                <p style={{ margin: '5px 0 0 0', color: 'var(--theme-dark)', fontWeight: 'bold' }}>
                  Comparativo entre sua resposta e o gabarito.
                </p>
              </div>
              <button onClick={fecharConsulta} className="hist-btn-back">Voltar</button>
            </header>

            {exameEmConsulta.perguntas.map((p, pIdx) => {
              const chaveRecurso = `${exameEmConsulta.provaId}_${pIdx}`;
              const recursoAtual = recursosAluno[chaveRecurso];

              return (
                <div key={pIdx} className="hist-question-box">
                  {p.anulada && (
                    <div style={{backgroundColor: 'var(--theme-cyan)', color: 'var(--theme-dark)', padding: '10px', borderRadius: '8px', fontWeight: 'bold', marginBottom: '15px', textAlign: 'center'}}>
                      ⚠️ GABARITO ANULADO - Ponto concedido a todos os discentes.
                    </div>
                  )}
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px', gap: '20px' }}>
                    <h4 style={{ margin: 0, flex: 1, color: 'var(--theme-dark)', fontSize: '18px', fontWeight: '900' }}>
                      Item {pIdx + 1}: {p.enunciado}
                    </h4>
                    
                    <div className="hist-action-buttons">
                      {!p.anulada && !recursoAtual && (
                        <button onClick={() => setModalRecurso({aberto: true, questaoIndex: pIdx, p: p})} className="hist-btn-recurso" title="Encontrou um erro no gabarito?">
                          ⚖️ Solicitar Revisão
                        </button>
                      )}

                      <button onClick={() => gerenciarAudio(p, pIdx)} className={`hist-audio-btn ${lendoIndex === pIdx ? 'active' : 'inactive'}`}>
                        <span>{lendoIndex === pIdx ? '⏹️ Parar' : '🔊 Ouvir'}</span>
                      </button>
                    </div>
                  </div>

                  {recursoAtual && (
                    <div style={{
                      backgroundColor: recursoAtual.status === 'pendente' ? 'var(--theme-opt-bg)' : (recursoAtual.status === 'deferido' ? 'var(--theme-cyan)' : '#ffeaea'),
                      border: `2px solid ${recursoAtual.status === 'pendente' ? 'var(--theme-orange)' : (recursoAtual.status === 'deferido' ? 'var(--theme-dark)' : 'var(--theme-red)')}`,
                      padding: '15px', borderRadius: '10px', marginBottom: '20px'
                    }}>
                      <div style={{fontWeight: '900', color: 'var(--theme-dark)', marginBottom: '5px', textTransform: 'uppercase'}}>
                        Status do Recurso: {recursoAtual.status}
                      </div>
                      <div style={{fontSize: '14px', color: 'var(--theme-text-dark)', fontStyle: 'italic', marginBottom: '10px'}}>
                        <strong>Sua Justificativa:</strong> "{recursoAtual.justificativa}"
                      </div>
                      {recursoAtual.status === 'indeferido' && recursoAtual.respostaProfessor && (
                        <div style={{fontSize: '14px', color: 'var(--theme-red)'}}>
                          <strong>Resposta do Docente:</strong> {recursoAtual.respostaProfessor}
                        </div>
                      )}
                      {recursoAtual.status === 'deferido' && (
                        <div style={{fontSize: '14px', color: 'var(--theme-dark)'}}>
                          <strong>Ação:</strong> O gabarito foi retificado no sistema para toda a turma.
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {p.tipo !== 'discursiva' ? (
                      p.opcoes.map((opt, oIdx) => {
                        const marcada = exameEmConsulta.respostasEstudante[pIdx] === oIdx;
                        const correta = p.correta === oIdx;
                        const rowClass = marcada ? 'hist-option-marked' : correta ? 'hist-option-correct' : 'hist-option-default';

                        return (
                          <div key={oIdx} className={`hist-option-row ${rowClass}`}>
                            <div style={{ width: '22px', height: '22px', borderRadius: '50%', border: '2px solid var(--theme-dark)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: marcada ? 'var(--theme-cyan)' : 'white' }}>
                              {marcada && <div style={{ width: '10px', height: '10px', background: 'var(--theme-dark)', borderRadius: '50%' }} />}
                            </div>
                            <span style={{ flex: 1, color: 'var(--theme-text-dark)' }}>{opt}</span>
                            <div style={{ display: 'flex', gap: '8px' }}>
                              {marcada && <span className="hist-badge hist-badge-user">SUA RESPOSTA</span>}
                              {correta && !p.anulada && <span className="hist-badge hist-badge-correct">GABARITO ✅</span>}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                        <div className="hist-option-marked" style={{ padding: '20px', backgroundColor: 'var(--theme-opt-bg)', border: '2px solid var(--theme-opt-border)' }}>
                          <strong style={{color: 'var(--theme-teal)', display: 'block', marginBottom: '10px'}}>📝 Sua Resposta:</strong>
                          <p style={{ margin: 0, color: 'var(--theme-dark)', whiteSpace: 'pre-wrap', fontStyle: 'italic', fontWeight: 'bold' }}>
                            {exameEmConsulta.respostasEstudante[pIdx] ? `"${exameEmConsulta.respostasEstudante[pIdx]}"` : <span style={{color: 'var(--theme-red)'}}>Questão não respondida.</span>}
                          </p>
                        </div>

                        {p.gabaritoEsperado && (
                          <div style={{ padding: '20px', backgroundColor: 'rgba(0, 223, 211, 0.1)', borderRadius: '10px', border: '2px dashed var(--theme-teal)' }}>
                            <strong style={{color: 'var(--theme-dark)', fontSize: '15px', display: 'block', marginBottom: '10px'}}>🎯 Padrão de Resposta Esperado pelo Docente:</strong>
                            <p style={{ margin: '0', color: 'var(--theme-text-dark)', fontSize: '14px', whiteSpace: 'pre-wrap', fontWeight: 'bold' }}>{p.gabaritoEsperado}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <button onClick={fecharConsulta} className="hist-btn-block">Fechar Revisão e Voltar</button>
          </div>
        ) : (
          <>
            <header className="hist-header" style={{ marginTop: '25px' }}>
              <h2 style={{ marginTop: 0 }}>🎓 Histórico Acadêmico de Proficiência</h2>
              <p>Selecione o período letivo para visualizar os resultados das suas avaliações.</p>
            </header>

            {Object.keys(historicoPorPeriodo).length === 0 ? (
              <div className="hist-card" style={{ textAlign: 'center', border: '3px dashed var(--theme-teal)', backgroundColor: 'transparent' }}>
                <p style={{ color: 'var(--theme-cyan)', fontWeight: 'bold', fontSize: '18px' }}>Nenhum registro localizado.</p>
              </div>
            ) : (
              Object.keys(historicoPorPeriodo).sort().reverse().map(periodo => (
                <section key={periodo} style={{ marginBottom: '25px' }}>
                  
                  {/* 🟢 ACCORDION HEADER (SANFONA) DO HISTÓRICO */}
                  <div onClick={() => alternarPeriodo(periodo)} className="hist-accordion-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
                    <h3 style={{ margin: 0 }}>🗓️ Período Letivo: {periodo}</h3>
                    <span style={{ transform: periodosAbertos[periodo] ? 'rotate(180deg)' : 'rotate(0deg)', transition: '0.3s', color: 'var(--theme-dark)', fontSize: '20px', fontWeight: 'bold' }}>▼</span>
                  </div>
                  
                  {periodosAbertos[periodo] && (
                    <div style={{ padding: '15px 0', animation: 'fadeIn 0.3s' }}>
                      {historicoPorPeriodo[periodo].map(item => (
                        <div 
                          key={item.id} 
                          className={`hist-item-row ${item.liberada ? 'hist-item-liberada' : 'hist-item-pendente'}`} 
                          style={{ cursor: item.liberada ? 'pointer' : 'not-allowed', opacity: item.liberada ? 1 : 0.8 }}
                          onClick={() => {
                            if (item.liberada) {
                              setExameEmConsulta(item);
                            } else {
                              setMensagemAlerta("⚠️ Avaliação em Auditoria!\n\nO gabarito, sua nota e os detalhes desta prova só ficarão disponíveis para consulta após a homologação do professor.");
                            }
                          }}
                        >
                          <div>
                            <span style={{ fontSize: '11px', fontWeight: '900', color: item.liberada ? 'var(--theme-dark)' : 'var(--theme-orange)', textTransform: 'uppercase' }}>
                              {item.liberada ? '✅ Resultado Homologado' : '🔸 Em Auditoria'}
                            </span>
                            <h4 style={{ margin: '8px 0 5px 0', fontSize: '18px', color: 'var(--theme-dark)', fontWeight: '900' }}>
                              {item.modulo}
                            </h4>
                            <p style={{ margin: 0, fontSize: '14px', color: 'var(--theme-teal)', fontWeight: 'bold' }}>
                              {item.disciplina}
                            </p>
                          </div>
                          {item.liberada && (
                            <div style={{ textAlign: 'center', minWidth: '80px', background: 'white', padding: '10px 15px', borderRadius: '10px', border: '2px solid var(--theme-opt-border)' }}>
                              <div style={{ fontSize: '11px', fontWeight: '900', color: 'var(--theme-teal)', letterSpacing: '1px', marginBottom: '2px' }}>NOTA</div>
                              <div style={{ fontSize: '28px', fontWeight: '900', color: 'var(--theme-dark)', lineHeight: '1' }}>{Number(item.pontuacao).toFixed(1)}</div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default HistoricoAcademico;