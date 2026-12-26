import './stage-leaf.css';

type Props={title:string;heading:string;line?:string;building?:boolean;still:boolean};

/** A cue from the selected shot can be read while the set is on its way.
 * The painted view is a window ornament, independent of the stage camera. */
export default function StageLeaf({title,heading,line,building=false,still}:Props){
  return <div className="stage-notice stage-leaf" data-still={still}>
    <div className="leaf-layout">
      <div className="leaf-script">
        <div className="leaf-heading">{heading}</div>
        <strong>{title}</strong>
        {line&&<p>{line}</p>}
        <div className="leaf-wait" role="status">
          <i aria-hidden="true"/>{building?'正在布置景物与人物':'正在打开戏台'}
        </div>
      </div>
      <svg className="leaf-window" aria-hidden="true" viewBox="0 0 400 400">
        <svg x="15" y="15" width="370" height="370" viewBox="355 174 690 690">
          <use href="#dream-gate"/>
        </svg>
        <path fill="#112f32" fillRule="evenodd" d="M0 0H400V400H0Z M124 16H276L384 124V276L276 384H124L16 276V124Z"/>
        <g stroke="#d6b77f" strokeLinejoin="round" fill="none">
          <path strokeWidth="2.3" d="M124 16H276L384 124V276L276 384H124L16 276V124Z"/>
          <path d="M121 8H279L392 121V279L279 392H121L8 279V121Z M128 25H272L375 128V272L272 375H128L25 272V128Z"/>
          {[0,90,180,270].map(angle=><g key={angle} transform={'rotate('+angle+' 200 200)'}>
            <path d="M114 40H163V25M237 25V40H286M135 25V55H101M135 40V68L90 68M286 55H265V25M265 40V68H310"/>
            <path d="M171 25L182 36M218 36L229 25M188 36L200 48L212 36L200 25Z"/>
          </g>)}
        </g>
      </svg>
    </div>
  </div>;
}
