# Guia de Publicação — Agenda Dr. Fábio Soares

## O que você vai configurar
- **Firebase** → banco de dados na nuvem (gratuito, do Google)
- **Vercel** → hospedagem do site (gratuito)

Tempo estimado: **25–35 minutos**

---

## ETAPA 1 — Criar o banco de dados no Firebase

### 1.1 Criar conta e projeto

1. Acesse **console.firebase.google.com**
2. Faça login com sua conta Google
3. Clique em **"Criar um projeto"**
4. Nome do projeto: `agenda-fabio-soares` → Clique em **Continuar**
5. Desative o Google Analytics (não precisa) → Clique em **Criar projeto**
6. Aguarde criar e clique em **Continuar**

### 1.2 Criar o banco de dados (Firestore)

1. No menu lateral esquerdo, clique em **"Firestore Database"**
2. Clique em **"Criar banco de dados"**
3. Escolha **"Iniciar no modo de produção"** → Clique em **Próximo**
4. Selecione a região **southamerica-east1 (São Paulo)** → Clique em **Ativar**
5. Aguarde criar o banco

### 1.3 Configurar as regras de segurança

1. No Firestore, clique na aba **"Regras"**
2. Apague tudo e cole o seguinte:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /appointments/{doc} {
      allow read, write: if true;
    }
    match /settings/{doc} {
      allow read: if true;
      allow write: if true;
    }
  }
}
```

3. Clique em **"Publicar"**

### 1.4 Obter as credenciais do Firebase

1. No menu lateral, clique no ícone de engrenagem ⚙️ → **"Configurações do projeto"**
2. Role a página até **"Seus aplicativos"**
3. Clique no ícone **`</>`** (Web)
4. Nome do app: `agenda-web` → Clique em **"Registrar app"**
5. Você vai ver um bloco de código com `firebaseConfig`. **Copie todos os valores!**

---

## ETAPA 2 — Configurar o arquivo firebase.js

1. Abra o arquivo **`src/firebase.js`** (que está na pasta do projeto)
2. Substitua os valores dentro de `firebaseConfig` pelos que você copiou:

```js
const firebaseConfig = {
  apiKey: "AIzaSy...",           // ← cole seu valor aqui
  authDomain: "agenda-fabio...", // ← cole seu valor aqui
  projectId: "agenda-fabio...",  // ← cole seu valor aqui
  storageBucket: "agenda-fab...",// ← cole seu valor aqui
  messagingSenderId: "12345...", // ← cole seu valor aqui
  appId: "1:12345:web:abcd..."   // ← cole seu valor aqui
};
```

3. **Salve o arquivo**

---

## ETAPA 3 — Publicar no Vercel

### 3.1 Criar conta no GitHub (se não tiver)

1. Acesse **github.com** → Clique em **"Sign up"**
2. Crie uma conta gratuita

### 3.2 Subir o projeto para o GitHub

1. Acesse **github.com/new**
2. Nome do repositório: `agenda-fabio-soares`
3. Deixe como **Privado** → Clique em **"Create repository"**
4. Siga as instruções para fazer upload dos arquivos

> 💡 **Dica:** Se precisar de ajuda para subir os arquivos, peça ao Claude e
> ele vai te guiar com prints.

### 3.3 Publicar no Vercel

1. Acesse **vercel.com** → Clique em **"Sign Up"**
2. Escolha **"Continue with GitHub"**
3. Autorize o acesso
4. Clique em **"New Project"**
5. Selecione o repositório `agenda-fabio-soares`
6. Clique em **"Deploy"**
7. Aguarde 2–3 minutos

Pronto! Você vai receber um link como:
`https://agenda-fabio-soares.vercel.app`

---

## ETAPA 4 — Domínio personalizado (opcional)

Se quiser um endereço como `agenda.doutorfabio.com.br`:

1. **Registrar domínio** → acesse **registro.br** (R$ 40/ano para .com.br)
2. No Vercel, vá em **Settings → Domains**
3. Digite seu domínio e siga as instruções de configuração de DNS

---

## Resumo dos links importantes

| Serviço | Link |
|---------|------|
| Firebase Console | console.firebase.google.com |
| Vercel | vercel.com |
| Registro de domínio .com.br | registro.br |

---

## Credenciais padrão do painel profissional

- Usuário: `fabio`
- Senha: `1234`

**⚠️ Troque a senha assim que publicar!**
Acesse: Painel Profissional → Configurar → Acesso ao Painel

