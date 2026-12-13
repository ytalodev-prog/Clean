# Portal Clean

## Iniciar localmente

Requer Node.js 18 ou superior. Na raiz do projeto, execute:

```bash
npm start
```

Abra `http://localhost:3000`. O servidor usa apenas módulos nativos do Node.js;
não é necessário instalar dependências. Para usar outra porta, defina `PORT`
antes de iniciar. O servidor local atende somente à própria máquina por padrão.

Para habilitar login, configure `SUPABASE_URL` e `SUPABASE_ANON_KEY` em
`3 - Portal completo (site e app)/web/config.js`. O portal também requer o banco
e as funções de servidor descritos em
[`3 - Portal completo (site e app)/LEIA-ME.md`](./3%20-%20Portal%20completo%20(site%20e%20app)/LEIA-ME.md).

## Funções Supabase no VS Code

As funções em `supabase/functions/` usam Deno. Instale o Deno CLI e a extensão
recomendada `denoland.vscode-deno`; as configurações deste workspace ativam o
servidor Deno somente nessa pasta para resolver os imports `npm:` e os tipos
globais `Deno`.

## Gerar a área de um cliente

O gerador Python foi substituído por JavaScript. Use:

```bash
npm run generate:client -- docs.json ID_DO_CLIENTE saida.html [mapa_assets.json]
```

Os caminhos dos arquivos de entrada e saída são relativos à pasta atual.
O arquivo `index.tpl.html` é carregado da pasta do gerador.

## Conteúdo

- `1 - Clean Equipe (Claude)/`: ferramenta da equipe para usar no Claude.
- `2 - Area do cliente (Claude)/`: modelo e gerador da página de cada cliente.
- `3 - Portal completo (site e app)/`: portal web, funções Supabase e banco.
- `4 - Prototipo/`: protótipo navegável legado.
