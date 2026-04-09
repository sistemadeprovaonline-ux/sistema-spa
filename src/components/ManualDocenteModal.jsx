import React from 'react';

const ManualDocenteModal = ({ onClose }) => {
  
  // 🟢 FUNÇÃO DE ROLAGEM SUAVE PARA O ÍNDICE
  const scrollToSection = (id) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(10, 46, 44, 0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, backdropFilter: 'blur(5px)' }}>
      <div style={{ background: 'white', padding: '0', borderRadius: '15px', width: '90%', maxWidth: '850px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 50px rgba(0,0,0,0.5)', borderTop: '8px solid var(--theme-teal)', display: 'flex', flexDirection: 'column' }}>
        
        {/* CABEÇALHO FIXO */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 30px', borderBottom: '2px solid #eee', background: 'white', position: 'sticky', top: 0, zIndex: 10, borderRadius: '15px 15px 0 0' }}>
          <h2 style={{ color: 'var(--theme-dark)', margin: 0, fontSize: '22px', fontWeight: '900' }}>📚 Manual Interativo do Docente</h2>
          <button onClick={onClose} style={{ background: '#fee2e2', border: 'none', width: '40px', height: '40px', borderRadius: '50%', fontSize: '18px', cursor: 'pointer', color: '#ef4444', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: '0.2s' }}>✖</button>
        </div>

        {/* CONTEÚDO DO MANUAL */}
        <div style={{ padding: '30px', color: '#374151', fontSize: '16px', lineHeight: '1.7' }}>
          <p style={{marginTop: 0}}>Bem-vindo ao Sistema de Proficiência Acadêmica (SPA). Este manual foi desenhado para facilitar a sua jornada pelo sistema, abordando desde a criação e agendamento seguro da primeira prova até o lançamento das notas e análise de recursos.</p>
          
          {/* ÍNDICE CLICÁVEL */}
          <div style={{ background: '#f8fafc', padding: '25px', borderRadius: '12px', marginBottom: '40px', border: '1px solid #e2e8f0' }}>
             <h3 style={{ margin: '0 0 15px 0', color: 'var(--theme-dark)', display: 'flex', alignItems: 'center', gap: '10px' }}>📑 Índice de Navegação</h3>
             <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
               <li><strong style={{ color: 'var(--theme-teal)', fontSize: '17px' }}>1️⃣ Módulo 1: Criação e Gestão de Avaliações</strong></li>
               <li style={{ paddingLeft: '25px' }}><button onClick={() => scrollToSection('mod1-p1')} style={{ background: 'none', border: 'none', color: '#0284c7', textDecoration: 'underline', cursor: 'pointer', fontSize: '15px', textAlign: 'left', padding: 0 }}>✍️ Passo 1: Configurando a Avaliação e Agendamento</button></li>
               <li style={{ paddingLeft: '25px' }}><button onClick={() => scrollToSection('mod1-p2')} style={{ background: 'none', border: 'none', color: '#0284c7', textDecoration: 'underline', cursor: 'pointer', fontSize: '15px', textAlign: 'left', padding: 0 }}>📥 Passo 2: O Assistente de Importação Inteligente</button></li>
               <li style={{ paddingLeft: '25px' }}><button onClick={() => scrollToSection('mod1-p3')} style={{ background: 'none', border: 'none', color: '#0284c7', textDecoration: 'underline', cursor: 'pointer', fontSize: '15px', textAlign: 'left', padding: 0 }}>📝 Passo 3: Adicionando Questões Manualmente</button></li>
               <li style={{ paddingLeft: '25px' }}><button onClick={() => scrollToSection('mod1-p4')} style={{ background: 'none', border: 'none', color: '#0284c7', textDecoration: 'underline', cursor: 'pointer', fontSize: '15px', textAlign: 'left', padding: 0 }}>✔️ Passo 4: Homologação e Confirmação Dupla</button></li>
               <li style={{ paddingLeft: '25px' }}><button onClick={() => scrollToSection('mod1-p5')} style={{ background: 'none', border: 'none', color: '#0284c7', textDecoration: 'underline', cursor: 'pointer', fontSize: '15px', textAlign: 'left', padding: 0 }}>📋 Passo 5: Dashboard de Avaliações Publicadas</button></li>
               
               <li style={{ marginTop: '10px' }}><strong style={{ color: 'var(--theme-orange)', fontSize: '17px' }}>2️⃣ Módulo 2: Painel de Correção e Auditoria</strong></li>
               <li style={{ paddingLeft: '25px' }}><button onClick={() => scrollToSection('mod2-p1')} style={{ background: 'none', border: 'none', color: '#0284c7', textDecoration: 'underline', cursor: 'pointer', fontSize: '15px', textAlign: 'left', padding: 0 }}>🔍 Passo 1: Homologando Protocolos (Corrigindo Provas)</button></li>
               <li style={{ paddingLeft: '25px' }}><button onClick={() => scrollToSection('mod2-p2')} style={{ background: 'none', border: 'none', color: '#0284c7', textDecoration: 'underline', cursor: 'pointer', fontSize: '15px', textAlign: 'left', padding: 0 }}>🛠️ Passo 2: O Modo de Retificação (Mudar Gabarito)</button></li>
               <li style={{ paddingLeft: '25px' }}><button onClick={() => scrollToSection('mod2-p3')} style={{ background: 'none', border: 'none', color: '#0284c7', textDecoration: 'underline', cursor: 'pointer', fontSize: '15px', textAlign: 'left', padding: 0 }}>⚖️ Passo 3: Julgamento de Recursos</button></li>
               <li style={{ paddingLeft: '25px' }}><button onClick={() => scrollToSection('mod2-p4')} style={{ background: 'none', border: 'none', color: '#0284c7', textDecoration: 'underline', cursor: 'pointer', fontSize: '15px', textAlign: 'left', padding: 0 }}>📊 Passo 4: Histórico e Auditoria Geral (A Tabela)</button></li>
             </ul>
          </div>

          {/* === MÓDULO 1 === */}
          <h2 style={{ color: 'var(--theme-dark)', borderBottom: '3px solid var(--theme-teal)', paddingBottom: '10px', marginTop: '0' }}>1️⃣ Módulo 1: Criação e Gestão de Avaliações</h2>
          <p>Este módulo permite planejar, agendar e distribuir suas provas com facilidade. Para acessar, clique em <strong>Gestão de Avaliações</strong> no menu principal.</p>

          <h3 id="mod1-p1" style={{ color: 'var(--theme-teal)', marginTop: '30px' }}>✍️ Passo 1: Configurando a Avaliação e Agendamento</h3>
          <p>Ao abrir o painel, a primeira seção que você verá é o formulário de configuração.</p>
          <img src="https://firebasestorage.googleapis.com/v0/b/sistema-de-prova-online.firebasestorage.app/o/manual-docente%2F01-form-criar-prova.png?alt=media&token=ea5e17a3-2baf-4473-85d1-ea4e1222b323" alt="Formulário de Prova" style={{ width: '100%', borderRadius: '10px', boxShadow: '0 4px 15px rgba(0,0,0,0.1)', margin: '15px 0', border: '1px solid #e2e8f0' }} />
          <ol style={{ paddingLeft: '20px' }}>
            <li><strong>Designação / Título do Exame:</strong> Dê um nome claro para sua avaliação (Ex: <em>P1 de Anatomia</em>).</li>
            <li><strong>Turma / Período Alvo:</strong> Selecione a turma específica (do 1º ao 8º período, Internato ou Todas as Turmas).</li>
            <li><strong>Unidade Curricular (Matéria):</strong> O sistema seleciona automaticamente as disciplinas.</li>
            <li><strong>Duração:</strong> Insira o tempo, em minutos, que o aluno terá para realizar a prova.</li>
            <li><strong>🗓️ Agendamento e Liberação (MUITO IMPORTANTE):</strong> Defina a <strong>Data/Hora de Abertura</strong> e a <strong>Data/Hora de Fechamento</strong>.</li>
          </ol>
          <div style={{ background: '#fffbeb', borderLeft: '4px solid #fbbf24', padding: '15px', borderRadius: '4px', margin: '20px 0' }}>
            <strong>🔒 Trava de Segurança:</strong> O aluno até poderá ver que a prova existe no painel dele, mas o botão de iniciar ficará bloqueado ("Abre dia X") até o minuto exato que você definir aqui. O sistema usa o relógio oficial do servidor, impedindo fraudes de horário.
          </div>

          <h3 id="mod1-p2" style={{ color: 'var(--theme-teal)', marginTop: '40px' }}>📥 Passo 2: O Assistente de Importação Inteligente</h3>
          <p>Se você já possui as questões em um documento do Word, não precisa digitá-las uma a uma.</p>
          <img src="https://firebasestorage.googleapis.com/v0/b/sistema-de-prova-online.firebasestorage.app/o/manual-docente%2F02-assistente-importacao.png?alt=media&token=eb1e3994-0009-42af-a99e-33569f04020d" alt="Assistente de Importação" style={{ width: '100%', borderRadius: '10px', boxShadow: '0 4px 15px rgba(0,0,0,0.1)', margin: '15px 0', border: '1px solid #e2e8f0' }} />
          <ol style={{ paddingLeft: '20px' }}>
            <li>Clique no botão <strong>"📥 Importação Inteligente"</strong> no topo da tela.</li>
            <li>Copie e cole suas perguntas na caixa de texto.</li>
            <li>Para questões de múltipla escolha, marque a alternativa correta utilizando um asterisco <code>*</code> antes do texto.</li>
            <li>Clique em <strong>"Processar e Extrair Questões"</strong>.</li>
          </ol>

          <h3 id="mod1-p3" style={{ color: 'var(--theme-teal)', marginTop: '40px' }}>📝 Passo 3: Adicionando Questões Manualmente</h3>
          <p>Role até o final do formulário de criação para adicionar itens individualmente:</p>
          <img src="https://firebasestorage.googleapis.com/v0/b/sistema-de-prova-online.firebasestorage.app/o/manual-docente%2F03-botoes-adicionar-questoes.png?alt=media&token=0d722147-24c7-4143-b855-336c146d2257" alt="Botões Adicionar" style={{ width: '100%', borderRadius: '10px', boxShadow: '0 4px 15px rgba(0,0,0,0.1)', margin: '15px 0', border: '1px solid #e2e8f0' }} />
          <ul style={{ paddingLeft: '20px' }}>
            <li><strong>+ Adicionar Múltipla Escolha:</strong> O sistema criará um bloco com Enunciado e 4 alternativas. Marque a bolinha da alternativa correta.</li>
            <li><strong>+ Adicionar Discursiva (Voz):</strong> Preencha o enunciado e o <strong>Gabarito / Padrão de Resposta</strong>. Este gabarito aparecerá apenas para você na hora da correção manual.</li>
          </ul>

          <h3 id="mod1-p4" style={{ color: 'var(--theme-teal)', marginTop: '40px' }}>✔️ Passo 4: Homologação e Confirmação Dupla</h3>
          <p>Terminou de inserir as questões?</p>
          <img src="https://firebasestorage.googleapis.com/v0/b/sistema-de-prova-online.firebasestorage.app/o/manual-docente%2F04-modal-confirmacao-datas.png?alt=media&token=8bbd3d78-d310-403b-9a41-1160e88a1203" alt="Modal de Confirmação" style={{ width: '100%', borderRadius: '10px', boxShadow: '0 4px 15px rgba(0,0,0,0.1)', margin: '15px 0', border: '1px solid #e2e8f0' }} />
          <ol style={{ paddingLeft: '20px' }}>
            <li>Clique em <strong>"✔ Homologar Avaliação"</strong>.</li>
            <li>O sistema exibirá um Modal de Confirmação com as datas de Abertura e Fechamento que você escolheu.</li>
            <li>Essa é a sua chance de revisar o agendamento! Clique em <strong>"Sim, Datas Corretas"</strong> para publicar.</li>
          </ol>

          <h3 id="mod1-p5" style={{ color: 'var(--theme-teal)', marginTop: '40px' }}>📋 Passo 5: Dashboard de Avaliações Publicadas</h3>
          <p>Logo abaixo do formulário, você encontra o seu painel de gestão.</p>
          <img src="https://firebasestorage.googleapis.com/v0/b/sistema-de-prova-online.firebasestorage.app/o/manual-docente%2F05-dashboard-avaliacoes.png?alt=media&token=63527bf9-d7c9-407a-8ae5-79808bf1117d" alt="Dashboard de Provas" style={{ width: '100%', borderRadius: '10px', boxShadow: '0 4px 15px rgba(0,0,0,0.1)', margin: '15px 0', border: '1px solid #e2e8f0' }} />
          <ul style={{ paddingLeft: '20px' }}>
            <li>Use a <strong>Barra de Pesquisa</strong> para encontrar provas antigas rapidamente.</li>
            <li>Cada prova é exibida como um <strong>Cartão</strong> detalhando a estrutura e a janela de disponibilidade.</li>
            <li><strong>🟢 Livre para Exclusão:</strong> Nenhum aluno abriu a prova ainda. Você pode excluí-la.</li>
            <li><strong>🔴 Em Uso / Realizada:</strong> A prova já foi iniciada por algum aluno ou o prazo encerrou. O botão de excluir é ocultado.</li>
          </ul>

          {/* === MÓDULO 2 === */}
          <h2 style={{ color: 'var(--theme-dark)', borderBottom: '3px solid var(--theme-orange)', paddingBottom: '10px', marginTop: '60px' }}>2️⃣ Módulo 2: Painel de Correção, Auditoria e Recursos</h2>
          <p>Acesse a aba <strong>⚖️ Auditoria</strong>. Este painel é o "coração" da sua correção, com um design limpo e livre de interrupções.</p>

          <h3 id="mod2-p1" style={{ color: 'var(--theme-orange)', marginTop: '30px' }}>🔍 Passo 1: Homologando Protocolos (Corrigindo Provas)</h3>
          <p>Seus alunos finalizaram as provas! O que fazer agora?</p>
          <img src="https://firebasestorage.googleapis.com/v0/b/sistema-de-prova-online.firebasestorage.app/o/manual-docente%2F06-protocolos-pendentes.png?alt=media&token=7843b721-0366-498d-a6a4-a896d283c0c9" alt="Protocolos Pendentes" style={{ width: '100%', borderRadius: '10px', boxShadow: '0 4px 15px rgba(0,0,0,0.1)', margin: '15px 0', border: '1px solid #e2e8f0' }} />
          <ol style={{ paddingLeft: '20px' }}>
            <li>Na seção <strong>"📄 Protocolos Aguardando Homologação"</strong>, abra o semestre atual.</li>
            <li>Se a prova for 100% objetiva, o sistema já traz a nota exata calculada. Se possuir discursivas, aparecerá um aviso laranja ⚠️ <em>Requer Correção Manual</em>.</li>
            <li><strong>Clique em cima do cartão do aluno</strong> para abrir e ler a prova dele (acertos, erros e os textos digitados/ditados).</li>
            <li>Feche a consulta, insira a nota e clique em <strong>Homologar ✅</strong>. O aluno será notificado instantaneamente por e-mail!</li>
          </ol>

          <h3 id="mod2-p2" style={{ color: 'var(--theme-orange)', marginTop: '40px' }}>🛠️ Passo 2: O Modo de Retificação (Mudar Gabarito)</h3>
          <p>Se uma questão for mal formulada e precisar ser anulada, o SPA tem a ferramenta nativa para isso.</p>
          <img src="https://firebasestorage.googleapis.com/v0/b/sistema-de-prova-online.firebasestorage.app/o/manual-docente%2F07-modo-retificacao.png?alt=media&token=806fb676-d59b-436d-891b-f7c799533baf" alt="Modo Retificação" style={{ width: '100%', borderRadius: '10px', boxShadow: '0 4px 15px rgba(0,0,0,0.1)', margin: '15px 0', border: '1px solid #e2e8f0' }} />
          <ol style={{ paddingLeft: '20px' }}>
            <li>Ao consultar a prova de qualquer aluno, clique no botão laranja <strong>"⚙️ Retificar Gabarito"</strong>.</li>
            <li>Altere a alternativa correta ou clique em <strong>Anular Questão</strong>.</li>
            <li>Finalize clicando em <strong>"🚀 Salvar Alterações e Recalcular Notas"</strong>. O sistema atualizará a nota de <em>todos</em> os alunos automaticamente!</li>
          </ol>

          <h3 id="mod2-p3" style={{ color: 'var(--theme-orange)', marginTop: '40px' }}>⚖️ Passo 3: Julgamento de Recursos</h3>
          <p>Alunos que discordam da correção enviam recursos, que aparecem no topo do seu painel.</p>
          <img src="https://firebasestorage.googleapis.com/v0/b/sistema-de-prova-online.firebasestorage.app/o/manual-docente%2F08-modal-indeferir-recurso.png?alt=media&token=1192ac20-00a3-4dd5-b9a1-45e7612f200b" alt="Modal Recursos" style={{ width: '100%', borderRadius: '10px', boxShadow: '0 4px 15px rgba(0,0,0,0.1)', margin: '15px 0', border: '1px solid #e2e8f0' }} />
          <ol style={{ paddingLeft: '20px' }}>
            <li>Se você clicar em <strong>✅ Deferir</strong>, o SPA te leva automaticamente para o Modo de Retificação.</li>
            <li>Se você clicar em <strong>❌ Indeferir</strong>, o sistema abrirá uma janela solicitando que você digite uma <strong>Justificativa</strong>. Escreva o motivo da recusa; o aluno lerá essa mensagem no portal dele.</li>
          </ol>

          <h3 id="mod2-p4" style={{ color: 'var(--theme-orange)', marginTop: '40px' }}>📊 Passo 4: Histórico e Auditoria Geral (A Tabela Gerencial)</h3>
          <p>No final da página, você encontra o registro de tudo o que já aconteceu.</p>
          <img src="https://firebasestorage.googleapis.com/v0/b/sistema-de-prova-online.firebasestorage.app/o/manual-docente%2F09-tabela-historico.png?alt=media&token=e785fb22-61de-481e-b388-f5fd3e6cae11" alt="Tabela de Histórico" style={{ width: '100%', borderRadius: '10px', boxShadow: '0 4px 15px rgba(0,0,0,0.1)', margin: '15px 0', border: '1px solid #e2e8f0' }} />
          <ul style={{ paddingLeft: '20px', paddingBottom: '30px' }}>
            <li>Projetada em formato de <strong>Tabela Profissional</strong> (linhas e colunas), permite que você escaneie as notas de dezenas de alunos de uma só vez.</li>
            <li>Use a barra de pesquisa para filtrar por nome ou RA.</li>
            <li>Alunos com nota homologada ficam com o status verde; pendentes ficam em laranja.</li>
            <li>Clique em qualquer linha da tabela para rever a prova do aluno a qualquer momento.</li>
          </ul>
          
        </div>
        {/* BOTÃO FINAL DE FECHAR E DOWNLOAD */}
        <div style={{ padding: '20px 30px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', borderRadius: '0 0 15px 15px', display: 'flex', justifyContent: 'flex-end', gap: '15px', flexWrap: 'wrap' }}>
           
           {/* 🟢 NOVO BOTÃO DE DOWNLOAD DO PDF */}
           <a 
             href="https://firebasestorage.googleapis.com/v0/b/sistema-de-prova-online.firebasestorage.app/o/manual-docente%2Fmanual_docente.pdf?alt=media&token=c2f8df76-7131-4b3e-bd86-32516cbb76fe" 
             target="_blank" 
             rel="noopener noreferrer"
             style={{ padding: '12px 25px', backgroundColor: 'white', color: 'var(--theme-dark)', border: '2px solid var(--theme-dark)', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s' }}
             onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f1f5f9'; }}
             onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'white'; }}
           >
             📄 Baixar versão em PDF
           </a>

           <button onClick={onClose} style={{ padding: '12px 25px', backgroundColor: 'var(--theme-dark)', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', transition: 'all 0.2s' }} onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--theme-teal)'; }} onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'var(--theme-dark)'; }}>
             Entendi, fechar manual
           </button>
        </div>
      </div>
    </div>
  );
};

export default ManualDocenteModal;