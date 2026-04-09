const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

// 1. FUNÇÃO: BUSCAR PROVA (Com CORS e Invoker Público forçados)
exports.getprovasemgabarito = onCall({ 
  region: "southamerica-east1", 
  cors: true, 
  invoker: "public" // <-- ISSO AQUI RESOLVE O BLOQUEIO DE IAM/CORS AUTOMATICAMENTE
}, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Usuário não autenticado.");
  }

  const provaId = request.data.provaId;
  if (!provaId) {
    throw new HttpsError("invalid-argument", "ID da prova não informado.");
  }

  try {
    const snap = await db.collection("provas").doc(provaId).get();
    if (!snap.exists) {
      throw new HttpsError("not-found", "Prova não encontrada no banco de dados.");
    }

    const dados = snap.data();

    // ===============================================================
    // 🛡️ TRAVA DE SEGURANÇA BACKEND (ANTI-FRAUDE DE RELÓGIO)
    // ===============================================================
    const horaServidorGoogle = new Date();

    if (dados.dataHoraInicio && dados.dataHoraFim) {
      const inicio = new Date(dados.dataHoraInicio);
      const fim = new Date(dados.dataHoraFim);

      if (horaServidorGoogle < inicio) {
        throw new HttpsError(
          "failed-precondition", 
          "ACESSO NEGADO: A prova ainda não está aberta. Se o botão estava liberado, verifique o fuso horário do seu dispositivo."
        );
      }

      if (horaServidorGoogle > fim) {
        throw new HttpsError(
          "failed-precondition", 
          "ACESSO NEGADO: O prazo oficial para realizar esta avaliação já foi encerrado."
        );
      }
    }
    // ===============================================================

    if (!dados.perguntas || !Array.isArray(dados.perguntas)) {
      return { ...dados, perguntas: [] };
    }

    let perguntasSeguras = dados.perguntas.map((p, index) => {
      const { correta, ...resto } = p;
      return { ...resto, idOriginal: index };
    });

    for (let i = perguntasSeguras.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [perguntasSeguras[i], perguntasSeguras[j]] = [perguntasSeguras[j], perguntasSeguras[i]];
    }

    return {
      titulo: dados.titulo,
      materia: dados.materia,
      tempoMinutos: dados.tempoMinutos,
      perguntas: perguntasSeguras
    };
  } catch (error) {
    throw new HttpsError("internal", error.message);
  }
});

// 2. FUNÇÃO: CORRIGIR E SALVAR NOTA (Com CORS e Invoker Público forçados)
exports.submeterecorrigir = onCall({ 
  region: "southamerica-east1", 
  cors: true, 
  invoker: "public" 
}, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Sessão expirada.");
  }

  const { provaId, respostasAluno } = request.data;

  try {
    const provaDoc = await db.collection("provas").doc(provaId).get();
    const perguntasOriginais = provaDoc.data().perguntas;

    let acertos = 0;
    Object.keys(respostasAluno).forEach((idOrig) => {
      if (perguntasOriginais[idOrig].correta === parseInt(respostasAluno[idOrig])) {
        acertos++;
      }
    });

    const notaFinal = (acertos / perguntasOriginais.length) * 10;

    await db.collection("tentativas").add({
      alunoId: request.auth.uid,
      alunoNome: request.auth.token.name || request.auth.token.email || "Estudante",
      provaId: provaId,
      tituloProva: provaDoc.data().titulo,
      nota: notaFinal,
      data: admin.firestore.FieldValue.serverTimestamp()
    });

    return { nota: notaFinal };
  } catch (error) {
    throw new HttpsError("internal", "Erro ao processar correção.");
  }
});