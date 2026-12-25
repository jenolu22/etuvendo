import React from 'react';
import { ArrowLeft, BookOpen, MessageCircle, ShieldCheck } from 'lucide-react';

export default function AuthFrame({ children, admin = false, onBack }) {
  return <main className={'illustrated-auth ' + (admin ? 'illustrated-auth-admin' : '')}>
    <div className="auth-scene"><header className="auth-scene-header"><button type="button" className="auth-scene-brand" onClick={onBack}><img src="/favicon.svg" alt="" width="42" height="42" /><strong>EtuVendo<span>{admin ? 'Centre de gestion' : 'Le marché de ton campus'}</span></strong></button><button type="button" className="auth-home-link" onClick={onBack}><ArrowLeft size={16} />Retour au marché</button></header>
      <div className="auth-split"><aside className="auth-illustration"><span className="page-kicker">{admin ? 'UNE COMMUNAUTÉ À ACCOMPAGNER' : 'TON CAMPUS. TES RENCONTRES. TES BONS PLANS.'}</span><h2>{admin ? <>Un campus qui avance,<br />une équipe qui veille.</> : <>La vie étudiante,<br /><em>en mieux.</em></>}</h2><p>{admin ? 'Un espace clair pour prendre soin de la communauté EtuVendo.' : 'Achète, vends et échange avec les étudiants autour de toi.'}</p><img className="auth-campus-art" src="/assets/onboarding/1.jpeg" alt="Étudiants sur leur campus" width="1024" height="1024" fetchPriority="high" /><div className="auth-scene-tags"><span><BookOpen size={15} />Bons plans</span><span><MessageCircle size={15} />Rencontres</span><span><ShieldCheck size={15} />Communauté</span></div></aside><div className="auth-form-side">{children}</div></div>
      <footer className="auth-scene-footer"><span>Un objet. Une rencontre. Une nouvelle histoire.</span><span>EtuVendo · {admin ? 'Espace équipe' : 'Entre étudiants'}</span></footer>
    </div>
  </main>;
}
