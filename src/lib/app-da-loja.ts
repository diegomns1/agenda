/*
 * App das lojas (28/11/2026). O app Android da Google Play é o próprio painel aberto por dentro do Chrome
 * (Trusted Web Activity): mesmo endereço, mesmo login, mesmas notificações. A diferença é que a loja não deixa
 * vender a assinatura por fora dela dentro do app. Então, aberto pelo app, o painel esconde preço, "Assinar" e
 * "Ver planos" (a profissional assina pelo site ou pelo link que chega no WhatsApp/e-mail; isso a loja permite).
 *
 * Como o painel sabe que está no app: o app abre `/?origem=android` e o Chrome manda o referrer
 * `android-app://<pacote>`. O script abaixo roda antes de a página aparecer e marca `<html data-loja="android">`;
 * o CSS (globals.css) esconde `.so-na-web` e mostra `.so-no-app`.
 *   - sessionStorage: vale para esta janela do app (o Chrome normal do celular é outra aba e não herda);
 *   - localStorage + "display-mode: standalone": quando o app abre direto numa tela (toque na notificação,
 *     atalho do ícone), sem o `?origem`. No Chrome normal a página não está em standalone, então lá nada some.
 */

/** Nome do pacote do app na Google Play (não dá para trocar depois de publicado). */
export const PACOTE_ANDROID = "app.vaguinha";

export const SCRIPT_APP_DA_LOJA = `(function(){try{var d=document.documentElement,s=window.sessionStorage,l=window.localStorage;var q=new URLSearchParams(location.search).get("origem");var r=document.referrer||"";if(q==="android"||r.indexOf("android-app://${PACOTE_ANDROID}")===0){s.setItem("vg-loja","android");l.setItem("vg-loja","android")}var a=s.getItem("vg-loja");if(!a&&l.getItem("vg-loja")&&window.matchMedia("(display-mode: standalone)").matches)a=l.getItem("vg-loja");if(a)d.setAttribute("data-loja",a)}catch(e){}})();`;

/** No navegador: a página está aberta pelo app de uma loja? (Só depois do script acima ter rodado.) */
export function abertoPeloAppDaLoja() {
  try {
    return document.documentElement.hasAttribute("data-loja");
  } catch {
    return false;
  }
}
