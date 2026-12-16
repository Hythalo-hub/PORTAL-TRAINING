const http = require("node:http");
const fs = require("node:fs");

function enviarArquivo(resposta, arquivo, tipo, status = 200) {
    const conteudo = fs.readFileSync(__dirname + "/" + arquivo);
    resposta.writeHead(status, { "Content-Type": tipo });
    resposta.end(conteudo);
}


function carregarEstudantes() {
    const texto = fs.readFileSync(
        __dirname + "/dados/estudantes.json", "utf-8"
    );
    return JSON.parse(texto);
}

function autenticar(matricula, senha) {
    const estudantes = carregarEstudantes();
    for (let i = 0; i < estudantes.length; i++) {
        const estudante = estudantes[i];
        if (estudante.matricula === matricula &&
            estudante.senha === senha) {
            return estudante;
        }
    }
    return null;
}

function escaparHTML(valor) {
    return String(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function gerarPortal(estudante) {
    let linhas = "";
    let totalExercicios = 0;
    let totalSeries = 0;
    const treinos = estudante.treinos;

    for (let i = 0; i < treinos.length; i++) {
        const treino = treinos[i];
        const exercicios = Object.keys(treino)
            .filter(function (chave) {
                return /^exercicio\d+$/.test(chave) && treino[chave];
            })
            .sort(function (a, b) {
                return Number(a.slice(9)) - Number(b.slice(9));
            });
        totalExercicios += exercicios.length;
        const quantidadeSeries = Number(treino.serie) || 0;
        const totalSeriesDoTreino = quantidadeSeries * exercicios.length;
        totalSeries += totalSeriesDoTreino;
        const celulasExercicios = exercicios.map(function (chave) {
            return `<td>${escaparHTML(treino[chave])}</td>`;
        }).join("");
        linhas += `
            <tr>
                <td>${escaparHTML(treino.nome)}</td>
                ${celulasExercicios}
                <td>${escaparHTML(quantidadeSeries)}</td>
                <td>${escaparHTML(totalSeriesDoTreino)}</td>
                <td>${escaparHTML(treino.descanso)}</td>
            </tr>`;
    }
    const quantidadeExercicios = Math.max.apply(null, treinos.map(function (treino) {
        return Object.keys(treino).filter(function (chave) {
            return /^exercicio\d+$/.test(chave) && treino[chave];
        }).length;
    }));
    let colunasExercicios = "";
    for (let i = 1; i <= quantidadeExercicios; i++) {
        colunasExercicios += `<th>Exercício ${i}</th>`;
    }
    let html = fs.readFileSync(
        __dirname + "/paginas/portal.html", "utf-8"
    );
    html = html.replace("{{NOME}}", () => escaparHTML(estudante.nome));
    html = html.replace("{{MATRICULA}}", () => escaparHTML(estudante.matricula));
    html = html.replace("{{TOTAL_TREINOS}}", treinos.length);
    html = html.replace("{{TOTAL_EXERCICIOS}}", totalExercicios);
    html = html.replace("{{TOTAL_SERIES}}", totalSeries);
    html = html.replace("{{COLUNAS_EXERCICIOS}}", () => colunasExercicios);
    html = html.replace("{{TREINOS}}", () => linhas);
    return html;
}

function processarLogin(requisicao, resposta) {
    let dados = "";
    requisicao.setEncoding("utf8");
    requisicao.on("data", function (parte) {
        dados += parte;
    });
    requisicao.on("end", function () {
        try {
            const formulario = new URLSearchParams(dados);
            const matricula = formulario.get("matricula");
            const senha = formulario.get("senha");
            const estudante = autenticar(matricula, senha);
            resposta.setHeader("Cache-Control", "no-store");
            if (estudante === null) {
                console.log("Acesso negado");
                enviarArquivo(resposta, "dados/paginas/erro.html",
                    "text/html; charset=utf-8", 401);
            } else {
                console.log("Acesso autorizado: " + estudante.matricula);
                const html = gerarPortal(estudante);
                resposta.writeHead(200, {
                    "Content-Type": "text/html; charset=utf-8"
                });
                resposta.end(html);
            }
        } catch (erro) {
            console.error(erro.message);
            resposta.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
            resposta.end("Erro interno do servidor");
        }
    });
}

const servidor = http.createServer(function (requisicao, resposta) {
    if (requisicao.method === "GET") {
        if (requisicao.url === "/" || requisicao.url === "/index.html") {
            enviarArquivo(resposta, "index.html", "text/html; charset=utf-8");
            return;
        } else if (requisicao.url === "/estilo.css") {
            enviarArquivo(resposta, "estilo.css", "text/css; charset=utf-8");
            return;
        } else if (requisicao.url === "/app.js") {
            enviarArquivo(resposta, "app.js", "text/javascript; charset=utf-8");
            return;
        }
    } else if (requisicao.method === "POST" && requisicao.url === "/login") {
        processarLogin(requisicao, resposta);
        return;
    }
    resposta.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    resposta.end("Página não encontrada");
});

servidor.listen(3000, "0.0.0.0");
console.log("Servidor iniciado em http://localhost:3000");