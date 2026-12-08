import type { Metadata } from "next";
import Link from "next/link";
import { Rodape } from "@/components/rodape";

export const metadata: Metadata = { title: "Política de Privacidade" };

const ATUALIZADA_EM = "8 de dezembro de 2026";
// Canal do titular (LGPD art. 41). Defina NEXT_PUBLIC_CONTATO_PRIVACIDADE na Vercel.
const CONTATO = process.env.NEXT_PUBLIC_CONTATO_PRIVACIDADE;

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold text-slate-900">{titulo}</h2>
      <div className="space-y-2 text-[15px] leading-relaxed text-slate-600">{children}</div>
    </section>
  );
}

export default function Privacidade() {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
      <Link href="/" className="text-sm font-medium text-blue-600 hover:underline">← Voltar</Link>

      <article className="card space-y-7">
        <header className="space-y-1">
          <p className="rotulo">LGPD · Lei nº 13.709/2018</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Política de Privacidade</h1>
          <p className="text-sm text-slate-500">Última atualização: {ATUALIZADA_EM}</p>
        </header>

        <p className="text-[15px] leading-relaxed text-slate-600">
          O <strong>Nossas Tarefas</strong> é um app para dividir as tarefas da casa entre as pessoas que moram juntas.
          Esta política explica, de forma direta, quais dados pessoais tratamos, por quê, com quem eles são
          compartilhados e como você exerce seus direitos.
        </p>

        <Secao titulo="1. Quem é o responsável">
          <p>
            O controlador dos dados é o responsável pelo app Nossas Tarefas, que também atua como encarregado pelo
            tratamento de dados pessoais.{" "}
            {CONTATO ? (
              <>Contato: <a href={`mailto:${CONTATO}`} className="text-blue-600 hover:underline">{CONTATO}</a>.</>
            ) : (
              <>Você pode exercer a maior parte dos seus direitos direto no app, em <em>Perfil → Privacidade e dados</em>.</>
            )}
          </p>
        </Secao>

        <Secao titulo="2. Quais dados tratamos">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Conta:</strong> e-mail, nome e foto de perfil (quando você entra com Google ou GitHub) e senha (guardada apenas como hash, nunca em texto).</li>
            <li><strong>Uso do app:</strong> tarefas que você cria, recebe ou conclui (incluindo tarefas recorrentes, o rodízio de quem faz e pedidos de troca com o recado opcional); datas, categorias e pontos; XP, nível, moedas, sequência, conquistas e prêmios resgatados.</li>
            <li><strong>Lar:</strong> o lar de que você participa, seu código de vínculo e os pedidos de vínculo enviados e recebidos.</li>
            <li><strong>Avatar:</strong> rosto, cor, acessório e moldura escolhidos.</li>
            <li><strong>Notificações:</strong> o histórico de avisos do app e, se você ativar, o endereço técnico de inscrição push do seu navegador e o nome do navegador.</li>
            <li><strong>Dados técnicos:</strong> cookies de sessão necessários para manter você conectado e registros de acesso do provedor de hospedagem e do banco de dados (como IP e horário), usados para segurança.</li>
          </ul>
          <p>Não usamos cookies de publicidade nem ferramentas de rastreamento ou análise de terceiros.</p>
        </Secao>

        <Secao titulo="3. Para que usamos e com qual base legal">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Fazer o app funcionar</strong> (login, tarefas, lar, gamificação, avatar): execução do serviço que você pediu ao criar a conta (art. 7º, V).</li>
            <li><strong>Enviar notificações push:</strong> seu consentimento, dado ao ativar no navegador; você pode desativar a qualquer momento no Perfil ou no próprio navegador (art. 7º, I).</li>
            <li><strong>Segurança e prevenção de abuso</strong> (registros de acesso): legítimo interesse e cumprimento do Marco Civil da Internet (art. 7º, II e IX).</li>
          </ul>
          <p>Não vendemos seus dados, não fazemos perfis para publicidade e não tomamos decisões automatizadas que afetem seus direitos.</p>
        </Secao>

        <Secao titulo="4. Quem vê seus dados dentro do app">
          <p>
            As pessoas do mesmo lar veem seu nome, avatar, nível, XP, moedas, sequência, conquistas, prêmios resgatados e as tarefas
            do lar. Quem não está no seu lar não vê nada disso. Seu código de vínculo só serve para alguém pedir para entrar no
            seu lar, e o pedido precisa ser aceito por você.
          </p>
        </Secao>

        <Secao titulo="5. Com quem compartilhamos (operadores)">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Supabase:</strong> banco de dados e autenticação, com servidores em São Paulo (Brasil).</li>
            <li><strong>Vercel:</strong> hospedagem do site, que pode processar requisições fora do Brasil.</li>
            <li><strong>Google e GitHub:</strong> apenas se você escolher entrar com eles; recebemos nome, e-mail e foto.</li>
            <li><strong>Serviços de push do seu navegador</strong> (Google, Apple, Mozilla ou Microsoft): recebem o conteúdo das notificações para entregá-las ao seu aparelho.</li>
          </ul>
          <p>
            Quando há transferência internacional, ela ocorre com fornecedores que adotam cláusulas contratuais e medidas de
            segurança compatíveis com a LGPD (art. 33).
          </p>
        </Secao>

        <Secao titulo="6. Por quanto tempo guardamos">
          <p>
            Enquanto sua conta existir. Ao excluir a conta, apagamos na hora seu perfil e todos os dados ligados a ela. Cópias de
            segurança dos provedores podem manter dados por um curto período, até serem sobrescritas. Registros de acesso podem ser
            mantidos pelo prazo exigido em lei.
          </p>
        </Secao>

        <Secao titulo="7. Seus direitos (art. 18)">
          <p>Você pode, a qualquer momento:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>confirmar que tratamos seus dados e <strong>acessá-los</strong>;</li>
            <li><strong>corrigir</strong> nome e avatar no Perfil;</li>
            <li><strong>baixar uma cópia</strong> dos seus dados em formato aberto (JSON), em <em>Perfil → Privacidade e dados</em>;</li>
            <li><strong>excluir sua conta</strong> e os dados ligados a ela, no mesmo lugar;</li>
            <li><strong>revogar o consentimento</strong> das notificações;</li>
            <li>pedir informações sobre com quem compartilhamos seus dados;</li>
            <li>reclamar à <strong>Autoridade Nacional de Proteção de Dados (ANPD)</strong>.</li>
          </ul>
          <p className="rounded-2xl bg-blue-50 p-3 text-sm text-blue-900 ring-1 ring-blue-100">
            Ao excluir a conta, as tarefas que você criou e as que eram suas também são apagadas. Tarefas de outras pessoas que
            você concluiu continuam com elas, sem o seu nome.
          </p>
        </Secao>

        <Secao titulo="8. Crianças e adolescentes">
          <p>
            O app pode ser usado por famílias. Contas de menores de idade devem ser criadas e acompanhadas por um dos pais ou
            responsável, que dá o consentimento específico exigido pelo art. 14 da LGPD.
          </p>
        </Secao>

        <Secao titulo="9. Segurança">
          <p>
            Usamos conexão criptografada (HTTPS), senhas com hash, regras de acesso no banco de dados que limitam cada pessoa ao
            próprio lar e chaves secretas guardadas em cofre. Nenhum sistema é 100% seguro; se ocorrer um incidente relevante,
            avisaremos as pessoas afetadas e a ANPD.
          </p>
        </Secao>

        <Secao titulo="10. Mudanças nesta política">
          <p>
            Se esta política mudar, atualizaremos a data no topo e, se a mudança for importante, avisaremos dentro do app.
          </p>
        </Secao>
      </article>
      <Rodape />
    </main>
  );
}
