import React, { useState, useEffect, useRef } from 'react';
import { HashRouter, Routes, Route, Link, Navigate } from 'react-router-dom';
import { auth, db } from './firebase-config';
import { onAuthStateChanged, signOut } from 'firebase/auth';
// 🟢 APENAS UMA LINHA DE IMPORTAÇÃO DO FIRESTORE (Resolve o erro do Vite)
import { doc, getDoc, updateDoc, arrayUnion, onSnapshot } from 'firebase/firestore';

import './App.css';
import LockScreen from './components/LockScreen';
import Login from './components/Login';
import Admin from './components/Admin';
import Professor from './components/Professor';
import Aluno from './components/Aluno';
import PainelCorrecao from './components/PainelCorrecao';
import HistoricoAcademico from './components/HistoricoAcademico';

// ========================================================
// 🟢 COMPONENTE DE DESCONEXÃO POR INATIVIDADE (REESCRITO E BLINDADO)
// ========================================================
const AutoLogout = ({ cargo, fazerLogout }) => {
  const [showWarning, setShowWarning] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const lastActivity = useRef(Date.now());
  const isWarningVisible = useRef(false);

  // Define o limite de tempo baseado no perfil
  const getTimeoutLimit = () => {
    // ⚙️ TEMPOS DE PRODUÇÃO OFICIAIS (Se quiser testar, mude aqui. Ex: 1 * 60 * 1000 para 1 min)
    if (cargo === 'admin') return 15 * 60 * 1000;      // 15 minutos
    if (cargo === 'professor') return 60 * 60 * 1000;  // 60 minutos
    if (cargo === 'aluno') return 30 * 60 * 1000;      // 30 minutos
    return 30 * 60 * 1000; 
  };

  useEffect(() => {
    const limit = getTimeoutLimit();
    
    // Lógica inteligente: se você testar com tempo muito curto (ex: 1 min), o aviso dura só metade.
    // Se for tempo oficial (ex: 15 min), o aviso será de exatos 60 segundos padrão.
    const warningDuration = limit <= 60000 ? Math.floor(limit / 2) : 60000;

    // Relógio mestre que roda a cada 1 segundo (Polling)
    const checkIdle = setInterval(() => {
      
      // REGRA DE OURO PARA ALUNOS: inatividade infinita durante a prova
      if (cargo === 'aluno') {
        const navbar = document.querySelector('.global-navbar');
        if (navbar && navbar.style.display === 'none') {
          lastActivity.current = Date.now(); // Força a "atividade" a ficar recente
          if (isWarningVisible.current) {
            setShowWarning(false);
            isWarningVisible.current = false;
          }
          return;
        }
      }

      const idleTime = Date.now() - lastActivity.current;

      // Condição 1: Passou do limite total? Desloga na hora.
      if (idleTime >= limit) {
        clearInterval(checkIdle);
        fazerLogout();
      } 
      // Condição 2: Entrou na zona de aviso? Mostra a tela e faz contagem.
      else if (idleTime >= limit - warningDuration) {
        if (!isWarningVisible.current) {
          setShowWarning(true);
          isWarningVisible.current = true;
        }
        // Atualiza os segundos na tela de forma matemática e precisa
        setCountdown(Math.ceil((limit - idleTime) / 1000));
      } 
      // Condição 3: Está ativo e tranquilo? Remove aviso, se estiver travado.
      else {
        if (isWarningVisible.current) {
          setShowWarning(false);
          isWarningVisible.current = false;
        }
      }
    }, 1000);

    // Escuta atividade do mouse/teclado para resetar o tempo
    const handleActivity = () => {
      // Se o modal estiver na tela, a pessoa DEVE clicar no botão (ignora o mouse mexendo no fundo)
      if (!isWarningVisible.current) {
        lastActivity.current = Date.now();
      }
    };

    const events = ['mousemove', 'keydown', 'scroll', 'click'];
    events.forEach(e => window.addEventListener(e, handleActivity));

    // Limpeza ao sair
    return () => {
      clearInterval(checkIdle);
      events.forEach(e => window.removeEventListener(e, handleActivity));
    };
  }, [cargo, fazerLogout]);

  // Ação do Botão "Continuar Conectado"
  const handleContinue = () => {
    lastActivity.current = Date.now(); // Reseta o relógio pra AGORA
    isWarningVisible.current = false;
    setShowWarning(false);
  };

  if (!showWarning) return null;

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999999, backdropFilter: 'blur(5px)' }}>
      <div style={{ background: 'white', padding: '40px', borderRadius: '15px', maxWidth: '450px', textAlign: 'center', boxShadow: '0 20px 40px rgba(0,0,0,0.5)', borderTop: '6px solid #f59e0b' }}>
        <span style={{ fontSize: '50px', display: 'block', marginBottom: '15px' }}>⏳</span>
        <h2 style={{ color: '#1e293b', margin: '0 0 15px 0' }}>Aviso de Inatividade</h2>
        <p style={{ color: '#475569', fontSize: '16px', lineHeight: '1.5', marginBottom: '25px' }}>
          Por questões de segurança, sua sessão será encerrada em <strong>{countdown} segundos</strong>. Você ainda está aí?
        </p>
        <button onClick={handleContinue} style={{ padding: '12px 30px', background: '#00504e', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '16px', width: '100%' }}>
          Sim, continuar conectado
        </button>
      </div>
    </div>
  );
};
// ========================================================


function App() {
  const [bloqueado, setBloqueado] = useState(false);
  const [motivoBloqueio, setMotivoBloqueio] = useState("");
  const [deviceId, setDeviceId] = useState("");
  const [usuarioAtual, setUsuarioAtual] = useState(null);
  const [cargo, setCargo] = useState(null);
  const [nomeUsuario, setNomeUsuario] = useState('');
  const [carregando, setCarregando] = useState(true);

  // ========================================================
  // 1. VERIFICAÇÃO DE LICENÇA EM TEMPO REAL (onSnapshot)
  // ========================================================
  useEffect(() => {
    const maquinaInfo = window.electronAPI 
      ? window.electronAPI.getMachineInfo() 
      : { id: "Web-Browser", hostname: "Navegador Web", mac: "N/A" };
      
    setDeviceId(maquinaInfo.hostname);
    
    const docRef = doc(db, "licenciamento", "idomed_01");

    // O onSnapshot escuta as mudanças no Firebase em tempo real
    const unsubscribeLicenca = onSnapshot(docRef, async (docSnap) => {
      try {
        if (docSnap.exists()) {
          const data = docSnap.data();
          const hoje = new Date();
          
          let dataExpiracao;
          if (data.data_expiracao && typeof data.data_expiracao.toDate === 'function') {
            dataExpiracao = data.data_expiracao.toDate();
          } else {
            dataExpiracao = new Date(data.data_expiracao);
          }

          if (data.cnpj_autorizado !== "48.912.707/0001-09" || data.status_ativo !== true || hoje > dataExpiracao) {
            setMotivoBloqueio("Licença bloqueada, inativa ou expirada.");
            setBloqueado(true);
            return;
          }

          if (maquinaInfo.id !== "Web-Browser" && maquinaInfo.id !== "FALHA") {
            const maquinas = data.maquinas_autorizadas || [];
            const maquinaEncontrada = maquinas.find(m => m.id === maquinaInfo.id);

            if (!maquinaEncontrada) {
              if (maquinas.length < 10) {
                const novoRegistro = {
                  id: maquinaInfo.id,
                  hostname: maquinaInfo.hostname,
                  mac: maquinaInfo.mac,
                  data_registro: new Date().toISOString(),
                  autorizado: false // Bloqueado por padrão (Fila de espera)
                };
                await updateDoc(docRef, { maquinas_autorizadas: arrayUnion(novoRegistro) });
                setMotivoBloqueio("Máquina registrada. Aguardando aprovação do Administrador.");
                setBloqueado(true);
              } else {
                setMotivoBloqueio("Limite de máquinas ativas atingido.");
                setBloqueado(true);
              }
            } else if (maquinaEncontrada.autorizado === false) {
              setMotivoBloqueio("Acesso em análise. Sua máquina aguarda aprovação do Administrador.");
              setBloqueado(true);
            } else {
              // SE FOI APROVADO PELO ADMIN, DESBLOQUEIA A TELA NA HORA!
              setBloqueado(false);
              setMotivoBloqueio(""); 
            }
          }
        } else {
          setMotivoBloqueio("Arquivo de licenciamento não localizado.");
          setBloqueado(true);
        }
      } catch (err) { 
        console.error("Erro Crítico de Licenciamento:", err);
        setMotivoBloqueio("Falha de comunicação com o servidor.");
        setBloqueado(true);
      }
    });

    return () => unsubscribeLicenca();
  }, []);

  // ========================================================
  // 2. VERIFICAÇÃO DE SESSÃO E CARGO DO USUÁRIO
  // ========================================================
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        if (user) {
          setUsuarioAtual(user);
          const docSnap = await getDoc(doc(db, "usuarios", user.uid));
          if (docSnap.exists()) {
            setCargo(docSnap.data().role);
            setNomeUsuario(docSnap.data().nome || 'Usuário');
          }
        } else {
          setUsuarioAtual(null);
          setCargo(null);
        }
      } catch (error) {
        console.error("Erro ao carregar dados do usuário:", error);
      } finally {
        setCarregando(false);
      }
    });
    
    return () => unsubscribe();
  }, []);

  const fazerLogout = async () => {
    try { 
      await signOut(auth); 
      window.location.hash = '/'; 
    } catch (error) { 
      console.error(error); 
    }
  };

  if (bloqueado) return <LockScreen motivo={motivoBloqueio} deviceId={deviceId} />;
  if (carregando) return <div className="loading-screen">Carregando o Sistema SPA...</div>;

  return (
    <HashRouter>
      
      {/* 🟢 MONITOR DE INATIVIDADE ATIVO QUANDO USUÁRIO ESTÁ LOGADO */}
      {usuarioAtual && cargo && <AutoLogout cargo={cargo} fazerLogout={fazerLogout} />}

      {usuarioAtual && cargo && (
        <nav className="global-navbar">
          <div className="nav-brand">SPA - Sistema de Proficiência Acadêmica</div>
          
          <div className="nav-links">
            {/* Ocultamos os links do topo para o Admin */}
            {cargo === 'admin' && null}
            
            {cargo === 'professor' && (
              <>
                <Link to="/professor">Minhas Turmas</Link>
                <Link to="/auditoria">Painel de Correção</Link>
              </>
            )}
            
            {cargo === 'aluno' && (
              <>
                <Link to="/aluno">Minhas Provas</Link>
                <Link to="/historico">Histórico Acadêmico</Link>
              </>
            )}
          </div>

          <div className="nav-user" style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <span>{nomeUsuario} ({cargo})</span>
            
            <button 
              onClick={fazerLogout} 
              style={{
                backgroundColor: 'transparent', color: '#06b6d4', border: '2px solid #06b6d4',
                padding: '6px 16px', borderRadius: '20px', fontWeight: '900', cursor: 'pointer', transition: 'all 0.3s ease',
              }}
              onMouseEnter={(e) => { e.target.style.backgroundColor = '#06b6d4'; e.target.style.color = '#062120'; }}
              onMouseLeave={(e) => { e.target.style.backgroundColor = 'transparent'; e.target.style.color = '#06b6d4'; }}
            >
              Sair da Conta
            </button>
          </div>
        </nav>
      )}

      <Routes>
        <Route path="/" element={usuarioAtual ? <Navigate to={`/${cargo}`} /> : <Login />} />
        <Route path="/admin" element={cargo === 'admin' ? <Admin /> : <Navigate to="/" />} />
        <Route path="/professor" element={cargo === 'professor' ? <Professor /> : <Navigate to="/" />} />
        <Route path="/aluno" element={cargo === 'aluno' ? <Aluno /> : <Navigate to="/" />} />
        <Route path="/historico" element={usuarioAtual ? <HistoricoAcademico /> : <Navigate to="/" />} />
        <Route path="/auditoria" element={usuarioAtual ? <PainelCorrecao /> : <Navigate to="/" />} />
      </Routes>
    </HashRouter>
  );
}

export default App;