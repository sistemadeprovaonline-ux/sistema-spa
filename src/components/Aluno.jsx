import React, { useState, useEffect, useRef } from 'react';
import { auth, db, functions } from '../firebase-config';
import { collection, getDocs, query, where, orderBy, doc, getDoc, setDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import './Aluno.css';

// 🟢 INTELIGÊNCIA DE CALENDÁRIO ACADÊMICO
const obterPeriodoAtual = () => {
  const data = new Date();
  const ano = data.getFullYear();
  const semestre = data.getMonth() < 6 ? '1º Semestre' : '2º Semestre';
  return `${ano} - ${semestre}`;
};

const Aluno = () => {
  const [isMobile, setIsMobile] = useState(false);
  const [examesPorPeriodo, setExamesPorPeriodo] = useState({});
  const [tentativasRealizadas, setTentativasRealizadas] = useState({});
  const [exameAtual, setExameAtual] = useState(null);
  const [respostas, setRespostas] = useState({}); 
  const [tempoRestante, setTempoRestante] = useState(0);
  const [carregando, setCarregando] = useState(true);
  
  const [periodosAbertos, setPeriodosAbertos] = useState({});
  const [modalConfirmacao, setModalConfirmacao] = useState(null); 
  const [mostrarModalAjuda, setMostrarModalAjuda] = useState(false); 
  
  const [modalAlerta, setModalAlerta] = useState(null); 

  const [lendoIndex, setLendoIndex] = useState(null); 
  const [carregandoAudioIndex, setCarregandoAudioIndex] = useState(null);
  const [vozSelecionada, setVozSelecionada] = useState('onyx'); 
  const audioAtualRef = useRef(null); 
  
  const [statusVoz, setStatusVoz] = useState({}); 
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

const OPENAI_API_KEY = import.meta.env.VITE_OPENAI_API_KEY;
  useEffect(() => {
    // 🟢 DETECÇÃO DE MOBILE APRIMORADA (Tamanho da tela + User Agent)
    const checkDevice = () => { 
      const mobile = window.innerWidth <= 1024 || 
                     /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      setIsMobile(mobile); 
    };
    checkDevice();
    window.addEventListener('resize', checkDevice);
    carregarAmbiente();
    
    return () => {
      window.removeEventListener('resize', checkDevice);
      if (audioAtualRef.current) {
        audioAtualRef.current.pause();
        audioAtualRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const navbar = document.querySelector('.global-navbar');
    if (navbar) {
      if (exameAtual) navbar.style.display = 'none'; 
      else navbar.style.display = 'flex'; 
    }
    return () => { if (navbar) navbar.style.display = 'flex'; };
  }, [exameAtual]);

  const carregarAmbiente = async () => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const queryExames = await getDocs(query(collection(db, "provas"), orderBy("dataCriacao", "desc")));
      const listaBruta = queryExames.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const q = query(collection(db, "tentativas"), where("alunoId", "==", user.uid));
      const queryTentativas = await getDocs(q);
      const statusMap = {};
      queryTentativas.forEach(doc => { if (doc.data().finalizada) statusMap[doc.data().provaId] = 'concluido'; });
      setTentativasRealizadas(statusMap);

      const agrupado = listaBruta.reduce((acc, exame) => {
        const periodo = exame.semestre || "Geral";
        if (!acc[periodo]) acc[periodo] = [];
        acc[periodo].push(exame);
        return acc;
      }, {});
      setExamesPorPeriodo(agrupado);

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

  const atualizarResposta = (questaoId, valor) => {
    setRespostas(prev => {
      const novasRespostas = { ...prev, [questaoId]: valor };
      if (exameAtual) localStorage.setItem(`spa_cache_${exameAtual.id}`, JSON.stringify(novasRespostas));
      return novasRespostas;
    });
  };

  const mostrarAviso = (titulo, mensagem) => {
    setModalAlerta({ titulo, mensagem });
  };

  const gerenciarAudio = async (pergunta, index) => {
    if (lendoIndex === index || carregandoAudioIndex === index) {
      if (audioAtualRef.current) {
        audioAtualRef.current.pause();
        audioAtualRef.current = null;
      }
      setLendoIndex(null);
      setCarregandoAudioIndex(null);
      return;
    }

    if (audioAtualRef.current) {
      audioAtualRef.current.pause();
      audioAtualRef.current = null;
    }
    setLendoIndex(null);
    setCarregandoAudioIndex(index);

    let texto = `Questão número ${index + 1}. . . ${pergunta.enunciado}. . . `;
    
    if (pergunta.tipo !== 'discursiva') {
      texto += `Preste atenção nas opções de resposta. . . `;
      const letras = ['A', 'B', 'C', 'D', 'E'];
      if (pergunta.opcoes) {
        pergunta.opcoes.forEach((opt, oIdx) => {
          const letra = letras[oIdx] || oIdx + 1;
          texto += `Alternativa ${letra}. . ${opt}. . . `;
        });
      }
    } else { 
      texto += `Para esta questão, grave ou digite a sua resposta.`; 
    }

    try {
      const response = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "tts-1", 
          input: texto,
          voice: vozSelecionada, 
          speed: 0.88,    
        })
      });

      if (!response.ok) throw new Error("Falha na API");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      
      audioAtualRef.current = audio;

      audio.onended = () => {
        setLendoIndex(null);
        audioAtualRef.current = null;
      };

      await audio.play();
      setCarregandoAudioIndex(null);
      setLendoIndex(index); 

    } catch (error) {
      console.error(error);
      setCarregandoAudioIndex(null);
      mostrarAviso("Erro de Áudio", "Não foi possível carregar a voz neural no momento.");
    }
  };

  const ditarResposta = async (questaoId) => {
    if (statusVoz[questaoId] === 'ouvindo') {
      setStatusVoz(prev => ({...prev, [questaoId]: 'aguardando'}));
      setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      }, 2000);
      return;
    }

    if (statusVoz[questaoId] === 'aguardando' || statusVoz[questaoId] === 'processando') return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      
      mediaRecorder.onstop = async () => {
        setStatusVoz(prev => ({...prev, [questaoId]: 'processando'}));
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' }); 
        
        if (audioBlob.size < 1000) {
           setStatusVoz(prev => ({...prev, [questaoId]: null}));
           stream.getTracks().forEach(t => t.stop());
           return;
        }

        const formData = new FormData();
        formData.append("file", audioBlob, "recording.webm");
        formData.append("model", "whisper-1");
        formData.append("language", "pt");
        formData.append("prompt", "Resposta acadêmica, direta e em português.");

        try {
          const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
            method: "POST",
            headers: { "Authorization": `Bearer ${OPENAI_API_KEY}` }, 
            body: formData
          });
          
          const data = await response.json();
          
          if (data.text) {
            const textoDetectado = data.text.trim();
            const textoMinusculo = textoDetectado.toLowerCase();
            
            const alucinacoesComuns = [
              "legendas pela comunidade amara.org", "legendas pela comunidade",
              "obrigado por assistir", "obrigado.", "tradução e legendagem",
              "inscreva-se no canal", "legendado por", "tradução:"
            ];

            const ehAlucinacao = alucinacoesComuns.some(frase => textoMinusculo.includes(frase));

            if (ehAlucinacao || textoDetectado.length <= 2) {
              mostrarAviso("Áudio Inválido", "Nenhum som claro foi captado pelo microfone. Verifique seu equipamento ou fale mais alto.");
            } else {
              const textoAtual = respostas[questaoId] || "";
              atualizarResposta(questaoId, textoAtual + (textoAtual ? " " : "") + textoDetectado);
            }
          }
        } catch (err) { 
          mostrarAviso("Erro na Transcrição", "Ocorreu um erro ao transcrever o áudio. Verifique sua conexão com a internet.");
        }
        
        setStatusVoz(prev => ({...prev, [questaoId]: null}));
        stream.getTracks().forEach(t => t.stop());
      };

      mediaRecorder.start();
      setStatusVoz(prev => ({...prev, [questaoId]: 'ouvindo'}));

    } catch (err) { 
      mostrarAviso("Microfone Indisponível", "O microfone não foi encontrado ou está bloqueado pelo sistema operacional.");
    }
  };

  const confirmarInicioAvaliacao = async () => {
    const exame = modalConfirmacao.dados;
    setModalConfirmacao(null);
    setCarregando(true);
    if (audioAtualRef.current) audioAtualRef.current.pause();
    try {
      const getProvaSegura = httpsCallable(functions, 'getprovasemgabarito');
      const resultado = await getProvaSegura({ provaId: exame.id });
      setExameAtual({ id: exame.id, ...resultado.data });
      setRespostas(JSON.parse(localStorage.getItem(`spa_cache_${exame.id}`)) || {});
      setTempoRestante(exame.tempoMinutos * 60);
    } catch (error) { console.error(error); }
    setCarregando(false);
  };

  const submeterProtocolo = async () => {
    setModalConfirmacao(null);
    setCarregando(true);
    if (audioAtualRef.current) audioAtualRef.current.pause();
    
    try {
      const provaRef = doc(db, "provas", exameAtual.id);
      const provaSnap = await getDoc(provaRef);
      let notaCalculada = 0;

      if (provaSnap.exists()) {
        const provaCompleta = provaSnap.data();
        let acertos = 0;
        let totalObjetivas = 0;

        if (provaCompleta && provaCompleta.perguntas) {
          provaCompleta.perguntas.forEach((p, index) => {
            if (p.tipo !== 'discursiva') {
              totalObjetivas++;
              const respostaAluno = respostas[p.idOriginal !== undefined ? p.idOriginal : index];
              if (respostaAluno === p.correta) acertos++;
            }
          });
        }
        notaCalculada = totalObjetivas > 0 ? parseFloat(((acertos / totalObjetivas) * 10).toFixed(1)) : 0;
      }

      const tentativaId = `${auth.currentUser.uid}_${exameAtual.id}`;
      await setDoc(doc(db, "tentativas", tentativaId), {
        alunoId: auth.currentUser.uid,
        provaId: exameAtual.id,
        respostas: respostas,
        nota: notaCalculada,
        finalizada: true,
        liberada: false, 
        data: new Date()
      }, { merge: true });

      localStorage.removeItem(`spa_cache_${exameAtual.id}`);
      setExameAtual(null);
      setRespostas({}); 
      
      mostrarAviso("✅ Avaliação Concluída", "Sua prova foi finalizada e entregue com sucesso ao sistema. Você já pode fechar esta tela ou retornar ao início.");
      
      await carregarAmbiente();
    } catch (error) { 
      mostrarAviso("Erro de Conexão", "Houve uma falha ao tentar enviar a prova. Suas respostas estão salvas, tente novamente.");
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    let timer;
    if (exameAtual && tempoRestante > 0) timer = setInterval(() => setTempoRestante(p => p - 1), 1000);
    if (tempoRestante <= 0 && exameAtual && !carregando) {
      submeterProtocolo();
    }
    return () => clearInterval(timer);
  }, [tempoRestante, exameAtual]);

  const alternarPeriodo = (periodo) => setPeriodosAbertos(prev => ({ ...prev, [periodo]: !prev[periodo] }));

  if (carregando) return <div className="loading-screen">Carregando...</div>;

  // 🟢 INTERRUPTOR DE CARREGAMENTO PARA MOBILE
  if (isMobile) {
    return (
      <div className="bloqueio-mobile">
        <div className="bloqueio-content">
          <div className="logo-circle">SPA</div>
          <h2 style={{ color: 'var(--theme-dark)' }}>Acesso Restrito</h2>
          <p style={{ color: '#475569', fontSize: '15px' }}>
            O sistema detectou um dispositivo móvel. Para garantir a estabilidade da sua avaliação e o correto funcionamento do microfone, <strong>utilize um computador (Desktop ou Notebook)</strong>.
          </p>
          <span className="badge-desktop">💻 Utilize um Computador</span>
        </div>
      </div>
    );
  }

  const obterStatusExame = (exame) => {
    if (tentativasRealizadas[exame.id] === 'concluido') return { texto: '✔️ Concluído', liberado: false };
    if (!exame.dataHoraInicio || !exame.dataHoraFim) return { texto: '▶️ Iniciar (Sem Prazo)', liberado: true }; 

    const agora = new Date();
    const inicio = new Date(exame.dataHoraInicio);
    const fim = new Date(exame.dataHoraFim);

    if (agora < inicio) {
      const formatado = `${inicio.getDate().toString().padStart(2,'0')}/${(inicio.getMonth()+1).toString().padStart(2,'0')} às ${inicio.getHours().toString().padStart(2,'0')}:${inicio.getMinutes().toString().padStart(2,'0')}`;
      return { texto: `🔒 Abre dia ${formatado}`, liberado: false };
    } else if (agora > fim) {
      return { texto: '⛔ Prazo Encerrado', liberado: false };
    }

    return { texto: '▶️ Iniciar Avaliação', liberado: true };
  };

  return (
    <div className="aluno-page-wrapper">
      
      {modalAlerta && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, backdropFilter: 'blur(3px)' }}>
          <div style={{ background: 'white', padding: '30px', borderRadius: '15px', maxWidth: '450px', width: '90%', textAlign: 'center', boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
            <h2 style={{ color: 'var(--theme-dark)', marginTop: 0, fontSize: '22px' }}>{modalAlerta.titulo}</h2>
            <p style={{ color: '#555', fontSize: '16px', lineHeight: '1.5', margin: '20px 0' }}>{modalAlerta.mensagem}</p>
            <button 
              onClick={() => setModalAlerta(null)} 
              style={{ width: '100%', padding: '12px', background: 'var(--theme-teal)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '15px' }}
            >
              OK, Entendi
            </button>
          </div>
        </div>
      )}

      {mostrarModalAjuda && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, backdropFilter: 'blur(5px)' }}>
          <div style={{ background: 'white', padding: '40px', borderRadius: '15px', width: '90%', maxWidth: '850px', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 50px rgba(0,0,0,0.3)' }}>
            
            <div style={{ borderBottom: '3px solid var(--theme-teal)', paddingBottom: '15px', marginBottom: '25px' }}>
              <h2 style={{ color: 'var(--theme-dark)', margin: 0, fontSize: '24px', fontWeight: '900' }}>🎓 Manual Interativo do Discente</h2>
            </div>
            
            <div style={{ color: '#475569', fontSize: '15px', lineHeight: '1.7' }}>
              <p style={{ fontSize: '16px', fontWeight: '500', color: 'var(--theme-dark)', marginBottom: '25px' }}>
                Bem-vindo ao Portal do Discente do Sistema de Proficiência Acadêmica (SPA). Leia com atenção o passo a passo abaixo para aprender a utilizar as ferramentas de inteligência artificial da sua prova:
              </p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                
                <div style={{ background: '#f8fafc', padding: '20px', borderRadius: '10px', borderLeft: '5px solid var(--theme-cyan)' }}>
                  <h3 style={{ margin: '0 0 10px 0', color: 'var(--theme-dark)', fontSize: '18px' }}>🔊 Como ouvir o enunciado (Leitor Neural)</h3>
                  <ol style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <li>No topo da prova, você verá um campo chamado <strong>"Escolha o Narrador"</strong>. Selecione a voz que achar mais confortável (masculina ou feminina).</li>
                    <li>Ao lado do título de cada questão, clique no botão azul <strong>"🔊 Ouvir Questão"</strong>.</li>
                    <li>O botão mudará para <span style={{ color: '#0ea5e9', fontWeight: 'bold' }}>"⏳ Carregando voz..."</span>. Aguarde de 2 a 4 segundos enquanto a inteligência artificial gera o áudio.</li>
                    <li>A leitura começará automaticamente. Se quiser interromper a leitura a qualquer momento, basta clicar em <strong>"⏹️ Parar Leitura"</strong>.</li>
                  </ol>
                </div>

                <div style={{ background: '#fffbeb', padding: '20px', borderRadius: '10px', borderLeft: '5px solid #f59e0b' }}>
                  <h3 style={{ margin: '0 0 10px 0', color: 'var(--theme-dark)', fontSize: '18px' }}>🎤 Como ditar sua resposta (Questões Discursivas)</h3>
                  <p style={{ margin: '0 0 10px 0', fontSize: '14px' }}>Você não precisa digitar textos longos. Siga os passos para ditar sua resposta e o sistema irá transcrevê-la:</p>
                  <ol style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <li>Clique no botão verde <strong>"🎤 Responder por Voz"</strong>. Se o navegador pedir permissão para usar o microfone, clique em <strong>"Permitir"</strong>.</li>
                    <li>O botão ficará vermelho (<span style={{ color: '#ef4444', fontWeight: 'bold' }}>"🛑 Clique para Parar..."</span>). Fale de forma clara, natural e no seu tempo.</li>
                    <li><strong>MUITO IMPORTANTE:</strong> Quando terminar de falar, você deve <strong>clicar no botão vermelho novamente</strong> para encerrar a gravação!</li>
                    <li>O botão ficará amarelo (<span style={{ color: '#d97706', fontWeight: 'bold' }}>"⚙️ Convertendo voz em texto..."</span>). Aguarde alguns segundos.</li>
                    <li>Pronto! Seu texto aparecerá na caixa de respostas. Você pode usar o teclado para corrigir alguma palavra ou apagar algo, se necessário.</li>
                  </ol>
                </div>

                <div style={{ background: 'white', padding: '20px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                  <h3 style={{ margin: '0 0 10px 0', color: 'var(--theme-dark)', fontSize: '18px' }}>📋 Regras Gerais da Avaliação</h3>
                  <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <li><strong>Foco Total:</strong> Durante a prova, o menu lateral sumirá para você ter mais espaço e foco na tela.</li>
                    <li><strong>Tempo:</strong> O relógio no topo não pode ser pausado. Se o tempo esgotar, a prova será entregue automaticamente com o que você já respondeu.</li>
                    <li><strong>Sessão Segura:</strong> Fora da prova, se você ficar 30 minutos sem mexer no mouse, o sistema encerrará sua conta por segurança. <strong>Fique tranquilo:</strong> durante a realização de uma prova, essa trava é desativada!</li>
                    <li><strong>Auditoria:</strong> Após a correção do professor, veja seu resultado e o gabarito na aba "Histórico Acadêmico". Você poderá pedir revisão por lá.</li>
                  </ul>
                </div>

              </div>
            </div>
            
            <button 
              onClick={() => setMostrarModalAjuda(false)} 
              style={{ width: '100%', marginTop: '30px', padding: '15px', backgroundColor: 'var(--theme-dark)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '16px', transition: 'background 0.3s' }}
              onMouseEnter={(e) => e.target.style.backgroundColor = 'var(--theme-teal)'}
              onMouseLeave={(e) => e.target.style.backgroundColor = 'var(--theme-dark)'}
            >
              Li e compreendi as instruções
            </button>
          </div>
        </div>
      )}

      {modalConfirmacao && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, backdropFilter: 'blur(3px)' }}>
          <div style={{ background: 'white', padding: '30px', borderRadius: '15px', maxWidth: '500px', width: '90%', textAlign: 'center', boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
            {modalConfirmacao.tipo === 'iniciar' ? (
              <>
                <h2 style={{ color: 'var(--theme-dark)' }}>⚠️ Atenção: Avaliação Oficial</h2>
                <p style={{ color: '#555', fontSize: '16px', margin: '20px 0', lineHeight: '1.5' }}>
                  Você está prestes a iniciar a avaliação <strong>{modalConfirmacao.dados.titulo}</strong>.<br/><br/>
                  O tempo começará a correr imediatamente e <strong>não poderá ser pausado</strong>.
                </p>
                <div style={{ display: 'flex', gap: '15px', justifyContent: 'center' }}>
                  <button onClick={() => setModalConfirmacao(null)} style={{ padding: '12px 24px', background: '#e2e8f0', color: '#475569', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '15px' }}>Cancelar</button>
                  <button onClick={confirmarInicioAvaliacao} style={{ padding: '12px 24px', background: 'var(--theme-teal)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '15px' }}>Sim, Iniciar Avaliação</button>
                </div>
              </>
            ) : (
              <>
                <h2 style={{ color: 'var(--theme-dark)' }}>Entregar Avaliação?</h2>
                <p style={{ color: '#555', fontSize: '16px', margin: '20px 0', lineHeight: '1.5' }}>Tem certeza que deseja finalizar e entregar sua prova? Essa ação não pode ser desfeita.</p>
                <div style={{ display: 'flex', gap: '15px', justifyContent: 'center' }}>
                  <button onClick={() => setModalConfirmacao(null)} style={{ padding: '12px 24px', background: '#e2e8f0', color: '#475569', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '15px' }}>Revisar mais um pouco</button>
                  <button onClick={submeterProtocolo} style={{ padding: '12px 24px', background: 'var(--theme-cyan)', color: 'var(--theme-dark)', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '15px' }}>Entregar Agora</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <div className="main-grid" style={exameAtual ? { display: 'block', width: '100%' } : {}}>
        
        {!exameAtual && (
          <aside className="sidebar">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '25px', marginBottom: '20px' }}>
              <h2 className="sidebar-title" style={{ margin: 0, paddingRight: '10px' }}>Portal do Discente</h2>
              <button 
                onClick={() => setMostrarModalAjuda(true)} 
                title="Manual de Ajuda"
                style={{ 
                  background: 'var(--theme-teal)', color: 'white', border: 'none', borderRadius: '6px', 
                  padding: '6px 12px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px', 
                  textTransform: 'uppercase', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' 
                }}
              >
                Ajuda
              </button>
            </div>
            
            {Object.keys(examesPorPeriodo).map(periodo => (
              <div key={periodo} className="period-section">
                <div onClick={() => alternarPeriodo(periodo)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', marginBottom: '10px' }}>
                  <h3 className="period-title" style={{ margin: 0 }}>{periodo}</h3>
                  <span style={{ transform: periodosAbertos[periodo] ? 'rotate(180deg)' : 'rotate(0deg)', transition: '0.3s', color: 'var(--theme-dark)', fontSize: '16px', fontWeight: 'bold' }}>▼</span>
                </div>
                
                {periodosAbertos[periodo] && examesPorPeriodo[periodo].map(exame => (
                  <div key={exame.id} className="exam-card-sidebar" style={{ animation: 'fadeIn 0.3s' }}>
                    <h4 className="exam-card-title">{exame.titulo}</h4>
                    <button 
                      onClick={() => {
                        if(obterStatusExame(exame).liberado) setModalConfirmacao({ tipo: 'iniciar', dados: exame });
                      }} 
                      className="exam-btn primary" 
                      disabled={!obterStatusExame(exame).liberado}
                      style={!obterStatusExame(exame).liberado ? { backgroundColor: '#e2e8f0', color: '#64748b', cursor: 'not-allowed', border: '1px solid #cbd5e1' } : {}}
                    >
                      {obterStatusExame(exame).texto}
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </aside>
        )}

        <main className="content-area" style={exameAtual ? { margin: '0 auto', width: '100%', maxWidth: '100%', padding: '30px 5%', transition: 'all 0.3s ease' } : {}}>
          {exameAtual ? (
            <>
              <div style={{ background: 'white', padding: '15px', borderRadius: '12px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '15px', border: '2px solid var(--theme-opt-border)' }}>
                <span style={{ fontWeight: 'bold', color: 'var(--theme-dark)' }}>🎙️ Escolha o Narrador:</span>
                <select 
                  value={vozSelecionada} 
                  onChange={(e) => setVozSelecionada(e.target.value)}
                  style={{ padding: '8px', borderRadius: '8px', border: '1px solid #ccc', outline: 'none', cursor: 'pointer' }}
                >
                  <option value="onyx">Onyx (Masculina Profunda - PADRÃO)</option>
                  <option value="echo">Echo (Masculina Firme)</option>
                  <option value="alloy">Alloy (Equilibrada)</option>
                  <option value="nova">Nova (Feminina Suave)</option>
                  <option value="shimmer">Shimmer (Feminina Vibrante)</option>
                  <option value="fable">Fable (Narrativa)</option>
                </select>
                <small style={{ color: '#777' }}>*Troque e clique em 'Ouvir Questão' para testar.</small>
              </div>

              <header className="exam-header-glass">
                <h1>{exameAtual.titulo}</h1>
                <div className="timer-box">⏳ {Math.floor(tempoRestante/60)}:{(tempoRestante%60).toString().padStart(2,'0')}</div>
              </header>

              {exameAtual.perguntas.map((p, i) => (
                <div key={i} className="question-card">
                  <div className="question-title-area">
                    <h2 style={{ color: 'var(--theme-teal)' }}>Questão {i+1}</h2>
                    <button 
                      onClick={() => gerenciarAudio(p, i)} 
                      className="btn-audio" 
                      style={{ backgroundColor: 'var(--theme-cyan)', color: 'var(--theme-dark)', border: 'none', padding: '8px 15px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
                    >
                      {carregandoAudioIndex === i 
                        ? '⏳ Carregando voz... Aguarde um momento' 
                        : lendoIndex === i 
                          ? '⏹️ Parar Leitura' 
                          : '🔊 Ouvir Questão'}
                    </button>
                  </div>

                  <p className="question-text"><strong>Enunciado:</strong> {p.enunciado}</p>
                  
                  {p.tipo === 'discursiva' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                      <button 
                        onClick={() => ditarResposta(i)} 
                        style={{ 
                          backgroundColor: statusVoz[i] === 'ouvindo' ? '#ef4444' : 
                                           statusVoz[i] === 'aguardando' ? '#f97316' : 
                                           statusVoz[i] === 'processando' ? '#f59e0b' : 'var(--theme-teal)', 
                          color: 'white', padding: '12px 20px', borderRadius: '8px', border: 'none', fontWeight: 'bold', cursor: 'pointer',
                          transition: 'all 0.3s', alignSelf: 'flex-start', display: 'flex', gap: '8px', alignItems: 'center'
                        }}
                        disabled={statusVoz[i] === 'processando' || statusVoz[i] === 'aguardando'}
                      >
                        {statusVoz[i] === 'ouvindo' ? '🛑 Clique para Parar e aguarde a transcrição' : 
                         statusVoz[i] === 'aguardando' ? '⏳ Salvando sua resposta...' :
                         statusVoz[i] === 'processando' ? '⚙️ Convertendo voz em texto...' : 
                         '🎤 Responder por Voz'}
                      </button>

                      <textarea 
                        className="res-textarea" 
                        value={respostas[i] || ''} 
                        onChange={(e) => atualizarResposta(i, e.target.value)} 
                        rows="6" 
                        placeholder={statusVoz[i] === 'processando' ? "Aguarde, escrevendo sua resposta..." : "Digite sua resposta ou use o microfone..."}
                        style={{ width: '100%', padding: '15px', borderRadius: '10px', backgroundColor: statusVoz[i] === 'processando' ? '#f3f4f6' : 'var(--theme-opt-bg)', border: '2px solid var(--theme-opt-border)', resize: 'vertical', minHeight: '150px' }} 
                      />
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {p.opcoes.map((opt, oIdx) => {
                        const letra = ['A', 'B', 'C', 'D', 'E'][oIdx] || oIdx + 1;
                        const isSelecionada = respostas[i] === oIdx;
                        return (
                          <label key={oIdx} className={`option-row ${isSelecionada ? 'selected' : ''}`}>
                            <input type="radio" checked={isSelecionada} onChange={() => atualizarResposta(i, oIdx)} style={{ display: 'none' }} />
                            <div className="custom-radio">{isSelecionada && <div className="radio-dot" />}</div>
                            <span className="option-letter" style={{ fontWeight: 'bold', marginRight: '10px', color: 'var(--theme-teal)' }}>{letra})</span>
                            <span className="option-text">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
              <button onClick={() => setModalConfirmacao({ tipo: 'finalizar' })} className="btn-finish-exam">✔ Finalizar e Entregar</button>
            </>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', minHeight: '60vh' }}>
              <div style={{ background: 'white', padding: '40px', borderRadius: '15px', maxWidth: '500px', width: '100%', textAlign: 'center', boxShadow: '0 10px 25px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '60px', display: 'block', marginBottom: '20px' }}>👋</span>
                <h2 style={{ color: 'var(--theme-dark)', margin: '0 0 15px 0', fontSize: '24px', fontWeight: '900' }}>Bem-vindo ao Portal</h2>
                <p style={{ color: '#64748b', fontSize: '16px', lineHeight: '1.6', margin: 0 }}>Selecione uma avaliação na barra lateral esquerda para começar. Fique atento aos prazos e leia as instruções com atenção.</p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
export default Aluno;