declare module 'virtual:demo-book' {
  const book:{
    scenes:import('../repertory/data').RepertoryScene[];
    chapters:Array<{number:number;title:string;hash:string;url:string;revision:string;paragraphs:string[]}>;
  };
  export default book;
}
interface Window {
  gardenDesktop?:{
    platform:'darwin'|'win32';version:string;
    savePicture():Promise<'saved'|'cancelled'|'extension'|'failed'>;
    isFullscreen():Promise<boolean>;setFullscreen(enabled:boolean):Promise<boolean>;quit():void;toggleMute():Promise<boolean>;
  };
}
