import React from 'react';

const LockScreen = ({ motivo, deviceId }) => {
  // 🟢 Inteligência de UI: Verifica se é um status de espera ou um erro/bloqueio real
  const isPendente = motivo && motivo.toLowerCase().includes('aguardando');
  
  // Define as cores com base no status (Azul suave para espera, Cinza escuro/Rose para bloqueio)
  const temaCor = isPendente ? '#0ea5e9' : '#f43f5e';
  const temaTitulo = isPendente ? 'Acesso em Análise' : 'Acesso Restrito';

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: '#0f172a', // Fundo azul marinho muito escuro e elegante
      color: '#f8fafc',
      fontFamily: '"Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      padding: '20px'
    }}>
      
      {/* CARTÃO PRINCIPAL */}
      <div style={{
        backgroundColor: '#1e293b', // Fundo do cartão ligeiramente mais claro que o fundo
        padding: '50px 40px',
        borderRadius: '24px',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        textAlign: 'center',
        maxWidth: '500px',
        width: '100%',
        borderTop: `4px solid ${temaCor}` // Detalhe sutil de cor no topo
      }}>
        
        {/* ÍCONE DINÂMICO (SVG embutido para não depender de bibliotecas) */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '25px' }}>
          {isPendente ? (
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke={temaCor} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
          ) : (
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke={temaCor} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              <line x1="9" y1="12" x2="15" y2="12"></line>
            </svg>
          )}
        </div>

        {/* TÍTULO E MENSAGEM */}
        <h1 style={{ fontSize: '24px', fontWeight: '600', marginBottom: '15px', color: '#f1f5f9' }}>
          {temaTitulo}
        </h1>
        
        <p style={{ fontSize: '16px', color: '#94a3b8', lineHeight: '1.6', marginBottom: '40px' }}>
          {motivo || "A licença deste computador precisa ser verificada pelo administrador."}
        </p>

        {/* CAIXA DE SUPORTE SUAVE */}
        <div style={{
          backgroundColor: '#0f172a',
          padding: '20px',
          borderRadius: '12px',
          textAlign: 'left',
          fontSize: '14px',
          color: '#cbd5e1'
        }}>
          <p style={{ fontWeight: '600', color: '#f8fafc', marginBottom: '12px', textAlign: 'center' }}>
            Suporte e Liberação de Acesso
          </p>
          
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '8px' }}>
            <span style={{ fontSize: '16px' }}>🏢</span> <strong>BL SOFT Sistemas</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '8px' }}>
            <span style={{ fontSize: '16px' }}>📧</span> suporte@blsoft.com.br
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
            <span style={{ fontSize: '16px' }}>📞</span> (21) 98438-0652
          </div>
        </div>
      </div>

      {/* RODAPÉ TÉCNICO (Fora do cartão, mais discreto) */}
      <div style={{ marginTop: '40px', color: '#475569', fontSize: '13px', textAlign: 'center' }}>
        <p>Identificador de Hardware Físico</p>
        <p style={{ fontFamily: 'monospace', letterSpacing: '1px', marginTop: '5px', color: '#64748b' }}>
          {deviceId || 'N/A'}
        </p>
      </div>

    </div>
  );
};

export default LockScreen;