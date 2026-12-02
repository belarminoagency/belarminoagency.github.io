/* Organização do Kaique · salvamento na nuvem
   Fora do Claude, entra com a conta do Kaique (a mesma dos outros apps) e guarda tudo no Firebase.
   Dentro do Claude, não faz nada: o app usa o banco do próprio Claude. */
(function(){
  if (window.claude && window.claude.use) return;
  var ADMIN = "belarminokaique581@gmail.com";
  var CFG = {apiKey:"AIzaSyBpl5GkIkQOtriiTyI0N5bsevM0E71hqq4",authDomain:"forja-f7ca8.firebaseapp.com",projectId:"forja-f7ca8",storageBucket:"forja-f7ca8.firebasestorage.app",messagingSenderId:"1011302668862",appId:"1:1011302668862:web:66c33e3c5f1579581e8f6f"};
  var pronto, conta = new Promise(function(r){ pronto = r; });
  var rota = function(p){ return p.replace(/^data\/users\/([^/]+)$/, "norte/$1/organizacao_kaique"); };
  window.claude = { use: function(k){ return conta.then(function(u){
    if (k === "user") return { id: function(){ return Promise.resolve(u.uid); } };
    if (k === "db") return { collection: function(p){ return firebase.firestore().collection(rota(p)); } };
    return null;
  }); } };

  var V = "10.12.2", libs = ["app", "auth", "firestore"];
  function carrega(i){
    if (i >= libs.length) return inicia();
    var s = document.createElement("script");
    s.src = "https://www.gstatic.com/firebasejs/" + V + "/firebase-" + libs[i] + "-compat.js";
    s.onload = function(){ carrega(i + 1); };
    document.head.appendChild(s);
  }

  var css = "#kNuvem{position:fixed;inset:0;z-index:99999;background:#1E3A2F;color:#fff;display:grid;place-items:center;padding:20px;font:16px/1.5 Inter,system-ui,sans-serif}"
    + "#kNuvem[hidden]{display:none}#kNuvem form{width:100%;max-width:380px;display:flex;flex-direction:column;gap:12px}"
    + "#kNuvem h1{margin:0;font-size:26px}#kNuvem p{margin:0;color:#C9D8CC;font-size:14px}"
    + "#kNuvem label{font-size:13px;font-weight:700;color:#E9B44C}#kNuvem input{width:100%;box-sizing:border-box;padding:12px 14px;border-radius:12px;border:1px solid #3d5a4c;background:#16302a;color:#fff;font:inherit}"
    + "#kNuvem button{padding:13px;border:0;border-radius:12px;background:#E9B44C;color:#1E3A2F;font:700 16px Inter,system-ui,sans-serif;cursor:pointer}"
    + "#kNuvem .err{color:#ff9b9b;min-height:20px}#kNuvem .lnk{background:none;color:#C9D8CC;text-decoration:underline;font-weight:500;font-size:14px;padding:4px}";
  function gate(msg){
    var g = document.getElementById("kNuvem");
    if (!g){
      var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
      g = document.createElement("div"); g.id = "kNuvem";
      g.innerHTML = '<form novalidate><h1>Organização do Kaique</h1><p>Entre com o mesmo e-mail e senha dos seus outros apps. Suas tarefas ficam salvas na nuvem e aparecem em qualquer aparelho.</p>'
        + '<div><label for="kE">E-mail</label><input id="kE" type="email" autocomplete="email" value="' + ADMIN + '"></div>'
        + '<div><label for="kP">Senha</label><input id="kP" type="password" autocomplete="current-password"></div>'
        + '<p class="err" id="kX" role="alert"></p><button type="submit" id="kB">Entrar</button><button type="button" class="lnk" id="kR">Esqueci a senha</button></form>';
      document.body.appendChild(g);
      g.querySelector("form").onsubmit = function(e){
        e.preventDefault(); var b = document.getElementById("kB"); b.disabled = true; b.textContent = "Entrando…";
        firebase.auth().signInWithEmailAndPassword(document.getElementById("kE").value.trim(), document.getElementById("kP").value)
          .catch(function(er){ document.getElementById("kX").textContent = /password|credential/.test(er.code) ? "E-mail ou senha errados." : (er.code === "auth/network-request-failed" ? "Sem internet. Tente de novo." : "Não deu certo. Tente de novo."); b.disabled = false; b.textContent = "Entrar"; });
      };
      document.getElementById("kR").onclick = function(){
        var em = document.getElementById("kE").value.trim();
        firebase.auth().sendPasswordResetEmail(em).then(function(){ document.getElementById("kX").textContent = "Mandamos um link pra " + em + "."; }).catch(function(){ document.getElementById("kX").textContent = "Não consegui mandar o link."; });
      };
    }
    document.getElementById("kX").textContent = msg || "";
    g.hidden = false;
  }

  function inicia(){
    try {
      if (!firebase.apps.length) firebase.initializeApp(CFG);
      try { firebase.firestore().settings({experimentalAutoDetectLongPolling:true, merge:true}); } catch(e){}
    } catch(e){ return; }
    firebase.auth().onAuthStateChanged(function(u){
      if (u && u.email === ADMIN){
        window.KAIQUE_FB = true;
        var g = document.getElementById("kNuvem"); if (g) g.hidden = true;
        pronto(u);
      } else if (u){ firebase.auth().signOut(); gate("Este app é só da conta do Kaique."); }
      else gate();
    });
  }
  window.KAIQUE_sair = function(){ try { firebase.auth().signOut().then(function(){ location.reload(); }); } catch(e){ location.reload(); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function(){ carrega(0); }); else carrega(0);
})();
