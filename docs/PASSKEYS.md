# Chave de acesso (passkey) — RAF Imóveis

A integração é opcional e permanece desligada por padrão. Quando um ambiente de teste define window.__RAF_PASSKEY_ENABLED = true antes de carregar raf-online.js, a tela de acesso oferece:

- cadastro da chave depois do primeiro login por e-mail e senha;
- retorno por signInWithPasskey() sem guardar a senha no RAF;
- cancelamento ou incompatibilidade com mensagem e fallback para e-mail/senha.

O fluxo usa o SDK @supabase/supabase-js 2.105.0 com auth.experimental.passkey: true. O navegador executa a cerimônia WebAuthn; o RAF não lê biometria, PIN ou a chave privada.

Antes de habilitar em qualquer ambiente, o projeto Supabase precisa ter Passkeys habilitado e o relying party configurado. O domínio, RP ID e as origens devem ser HTTPS e permanecer estáveis. Consulte a documentação oficial: <https://supabase.com/docs/guides/auth/passkeys>.

Validação ainda pendente neste repositório: não há ambiente Supabase descartável com Passkeys habilitado nem contas fictícias WebAuthn disponíveis nesta execução. Por isso a flag não é ativada no Pages nem no projeto Supabase de produção. O aceite necessário é cadastrar, entrar, cancelar e usar o fallback em Android/iOS (registrando se o autenticador foi emulado ou físico) com duas contas administrativas fictícias.
