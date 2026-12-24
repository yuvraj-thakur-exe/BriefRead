/* Mount the shared artwork whenever the account screen is rendered. */
let pixelCleanup=null,activePixelCanvas=null;
function mountAccountPixels(){
 const host=document.querySelector('.account-entry');
 if(activePixelCanvas&&!activePixelCanvas.isConnected){pixelCleanup?.();activePixelCanvas=null}
 if(!host||host.querySelector('.auth-pixels'))return;
 const canvas=document.createElement('canvas');canvas.className='auth-pixels';canvas.setAttribute('aria-hidden','true');
 host.prepend(canvas);activePixelCanvas=canvas;pixelCleanup=window.mountBriefPixels(canvas);
}
new MutationObserver(mountAccountPixels).observe(document.body,{childList:true,subtree:true});
mountAccountPixels();
