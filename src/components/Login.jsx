import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase-config';
import { signInWithEmailAndPassword, onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import './Login.css';

const Login = () => {
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tipoAcesso, setTipoAcesso] = useState('aluno'); 
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const docRef = doc(db, "usuarios", user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const role = docSnap.data().role;
            if (role === 'admin') navigate('/admin', { replace: true });
            else if (role === 'professor') navigate('/professor', { replace: true });
            else navigate('/aluno', { replace: true });
          }
        } catch (err) { console.error("Falha na validação de sessão:", err); }
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  const handleLogin = async (e) => {
    e.preventDefault(); 
    setErro('');
    setCarregando(true);
    const emailInstitucional = email.trim().toLowerCase();

    try {
      const userCredential = await signInWithEmailAndPassword(auth, emailInstitucional, password);
      const user = userCredential.user;
      const docRef = doc(db, "usuarios", user.uid);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const perfil = docSnap.data();
        if (perfil.role === 'admin') {
          navigate('/admin', { replace: true });
        } else if (perfil.role === tipoAcesso) {
          navigate(`/${perfil.role}`, { replace: true });
        } else {
          setErro(`Inconsistência de Perfil: Esta credencial não pertence ao ${tipoAcesso === 'aluno' ? 'Corpo Discente' : 'Corpo Docente'}.`);
          setCarregando(false);
          await auth.signOut(); 
        }
      } else {
        setErro("Registro Acadêmico não localizado. Contate a Administração.");
        setCarregando(false);
        await auth.signOut();
      }
    } catch (error) {
      setCarregando(false);
      setErro("Falha na autenticação. Verifique suas credenciais.");
    }
  };

  return (
    <div className="login-page-wrapper">
      
      {/* Marca IDOMED externa ao formulário */}
      <div className="login-brand">
        <div className="login-logo-circle">SPA</div>
        <h1 className="login-logo-text">Sistema de Proficiência Acadêmica</h1>
        <div className="login-logo-sub"></div>
      </div>

      <div className="login-card">
        <header className="login-header">
          <h2>Acesso Seguro</h2>
          <p>Identifique-se para acessar o portal</p>
        </header>

        <form onSubmit={handleLogin}>
          <label className="login-label">Perfil de Acesso:</label>
          <div className="login-tabs">
            <button 
              type="button" 
              onClick={() => setTipoAcesso('aluno')} 
              className={`login-tab-btn ${tipoAcesso === 'aluno' ? 'active' : ''}`}
            >
              🎓 Discente
            </button>
            <button 
              type="button" 
              onClick={() => setTipoAcesso('professor')} 
              className={`login-tab-btn ${tipoAcesso === 'professor' ? 'active' : ''}`}
            >
              👨‍🏫 Docente
            </button>
          </div>

          <label className="login-label">E-mail Institucional</label>
          <input 
            type="email" 
            value={email} 
            onChange={(e) => setEmail(e.target.value)} 
            required 
            placeholder="usuario@edu.br" 
            disabled={carregando} 
            className="login-input" 
          />

          <label className="login-label">Chave de Acesso</label>
          <input 
            type="password" 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
            required 
            placeholder="••••••••" 
            disabled={carregando} 
            className="login-input" 
          />

          <button type="submit" disabled={carregando} className="login-submit-btn">
            {carregando ? 'Validando Credenciais...' : 'Efetuar Autenticação'}
          </button>
        </form>

        {erro && <div className="login-error">⚠️ {erro}</div>}
      </div>
    </div>
  );
};

export default Login;