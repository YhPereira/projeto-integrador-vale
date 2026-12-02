# Vale Localiza

Aplicação React para consulta e movimentação de materiais, com API Flask. O frontend e a API podem ser executados localmente e configurados como serviços separados na Vercel.

## Requisitos

- Node.js 20 ou mais recente
- Python 3.10 ou mais recente
- PostgreSQL para uma implantação persistente

## Executar localmente no Windows

Abra dois terminais na pasta do projeto.

No primeiro:

```powershell
cd backend
python -m pip install -r requirements.txt
python app.py
```

Sem `DATABASE_URL`, o backend usa `backend/vale.db` para desenvolvimento local.

No segundo:

```powershell
cd frontend
npm install
npm run dev
```

Abra o endereço local mostrado pelo Vite, normalmente `http://127.0.0.1:5173`. O Vite encaminha as chamadas `/api` para o Flask em `http://127.0.0.1:5000`.

## Banco de dados em produção

A Vercel executa o Flask como função e não mantém alterações feitas em um arquivo SQLite entre execuções. Em produção, crie um banco PostgreSQL gerenciado e configure a variável `DATABASE_URL` somente no serviço `backend` da Vercel. A aplicação cria as tabelas e os dados de demonstração de forma idempotente na primeira requisição.

O arquivo `backend/schema_postgres.sql` é usado quando `DATABASE_URL` está definido. Os dados existentes em `backend/vale.db` não são copiados automaticamente para o PostgreSQL; exporte/importa-os separadamente se precisar preservá-los.

Não salve a URL do banco em arquivos versionados, nem use dados reais no sistema antes de adicionar autenticação e autorização. Atualmente as rotas de movimentação não exigem login.

## Publicar na Vercel

O `vercel.json` configura dois serviços: Vite/React para as páginas e Flask para `/api/*`. A funcionalidade Vercel Services está em beta; a conta/equipe da Vercel precisa permitir esse recurso.

1. Envie sua branch de trabalho ao GitHub e abra um Pull Request para revisão.
2. Na Vercel, importe `YhPereira/projeto-integrador-vale` pela integração do GitHub. Ser colaboradora no GitHub não concede automaticamente acesso à equipe/projeto da Vercel.
3. Configure `DATABASE_URL` nas variáveis de ambiente do serviço `backend` para Preview e Production. Não coloque credenciais no repositório.
4. Faça o deploy de Preview e teste as rotas e operações antes de pedir a publicação em Production.

Se não conseguir importar o repositório, peça à dona para conceder acesso de escrita no GitHub e, se o projeto pertencer a uma equipe Vercel, acesso a essa equipe. Como alternativa, use um fork na sua conta, desde que a equipe concorde com esse fluxo.

## Rotas da API

- `GET /api/health`
- `GET /api/items`
- `GET /api/warehouses`
- `GET /api/movements`
- `GET /api/statuses`
- `GET /api/employees`
- `GET /api/reports`
- `POST /api/items/<codigo>/action`
