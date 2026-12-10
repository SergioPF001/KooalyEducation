import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'

const onlineUsers = [
  { name: 'Ms. Sarah', online: true, gradient: true, src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCRC03Zi3UsVGOtQdossC1JC1iZ215mUm0br1KDWR1XWiM2pOjte8VH67F3rzY4hyNLd-nGIqSCz2yWzu_Y44pypfUBpiCb2AfI28__Alu0I7ZcAgndWORlI_A-6C38NJjGhy2RqbZOc0BuwUFQ9Lfc4ekyA_mX6VI9ci9SIb-4La58fsHH7MZS4gpoccgIV0XHPkO9M4M7oJ6jYkTmTA3RZVUUVeZ1P13IkI_UQpi9p4hu7EB0R4k3ng-5RXvEraQMoBxlelUvTBen' },
  { name: 'Alex J.', online: true, gradient: false, src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAIwbrveFE70vJAMHlMZbMEnHn3LcyFMVnaXtoM4BZX7Aj_OJ4LauKv1XFLeGf6eyAoFYeUMm4B9k8SbqEOiHFM_zH70ndXqInwxtJNBT0r9tfbFRfPoQRYd37G3zxx2i_3pzYQfwO2aVbsZBv_411PO7OT8GmBpZzLjdaxVPEnmL4nACuKYA3fTw5NAwU_5iw4XUSXHJzcAWoprr--vmu4NhPjq_1DOVtcZHOudkyZLBTJc4Ka4IvM1m6QwITgTyb9IvXOi-CIUT--' },
  { name: 'Mia R.', online: true, gradient: false, src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCG2ScnJye24_bxqzlMOOxV-fv1n1F-eCe4OAH7By4ug-R9_EvBOQ45II8k-CzwM-NxlEAcc5KecHojsIr3Doejh0REtsQhJi0god4LHM_tgsQ1hn6UCHnGZJBe8EA8igHkmMLuzo_pH8Sb6lZdppdCJDc_4pY8c5nHR1tQRo2knSKwbWPdNh1EAL3BmrRBGst7EcPf_TJ8kNIr54J49yEVyeIVFfwfjyUukS1copa067Q_tqZuQhuY0p-7EPsTOgHqjgDD8jiW0clW' },
  { name: 'Prof. Leo', online: false, gradient: false, src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA1Ly2Zcnzqr2zND9rhCSsywC8IUrETsHuFJMmkg8V3YXucl-oB9gGqoyu966cAH5xQoV-zTMilI4lz8SYg-sUF3YxiS_3HaizpKxvP8Wc2ROZ_lvJr1O85gA8kL8cb6h4o8LzkeimMM1hh1VDi88H31WyWMNU4LnHUhr7rIgzPxxBAIUpA3DESvApkXG1Fog7JpwDYLLt9VHrcV-Al8lJQPtSBaJwO-H3DJvAxrGeB3DJFttjzwa2U27RM-7YHpGebigQYseYT2Chl' },
  { name: 'Toby', online: true, gradient: false, src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA6TIXKeXe_ANIleHYJPN2bLlYO0DrJZ5XrdGNsfBbtv_u_5wojlKNjYFAtBlmfFONqNZhBvcgPLGXo-sebu2ORnY7PRjykD-3ouI8DEwpKKzAW6BOU6aCBiFDLWRELM4nS70tmtnKBoKGP-VFiWuVMGM_rTPnEdOePcfFpemEwjEbIkSSERyhMtsKIzm9pZEHzqqCSHQ-OS4Fy_YUIBom7xdEjCEFQE6h8QCjsgv5Rk3_Xa6eZ-2Vl_JSUn9r3sQSI6yA8tfu_Jwyb' },
]

export default function MensajeriaPage() {
  return (
    <div className="bg-background text-on-background h-screen flex overflow-hidden">

      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        <div className="h-16 w-full">
          <TopNavBar />
        </div>


        

        {/* Chat Workspace */}
        <div className="flex flex-1 min-h-0 overflow-hidden">

          {/* Left Pane: Conversations */}
          <section className="w-full md:w-96 flex flex-col bg-surface-container-low/50 border-r border-surface-container shrink-0">

            {/* Online Users */}
            <div className="px-6 py-6 border-b border-surface-container/50">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">En línea ahora</h3>
              <div className="flex gap-4 overflow-x-auto pb-2" style={{ scrollbarWidth: 'none' }}>
                {onlineUsers.map((user) => (
                  <div key={user.name} className="flex-shrink-0 flex flex-col items-center gap-2 cursor-pointer group">
                    <div className="relative">
                      <div className={`w-14 h-14 rounded-full p-1 group-hover:scale-105 transition-transform ${user.gradient ? 'bg-gradient-to-tr from-primary to-tertiary-container' : 'bg-surface-variant'}`}>
                        <div className="bg-white rounded-full p-0.5 w-full h-full">
                          <img className="w-full h-full rounded-full object-cover" alt={user.name} src={user.src} />
                        </div>
                      </div>
                      <div className={`absolute bottom-0 right-0 w-4 h-4 border-2 border-white rounded-full ${user.online ? 'bg-tertiary' : 'bg-slate-300'}`}></div>
                    </div>
                    <span className="text-[10px] font-bold text-on-surface-variant">{user.name}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Conversation List */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
              <div className="flex items-center justify-between px-2 mb-4">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Mensajes</h3>
                <button className="p-1 hover:bg-white rounded-lg transition-all text-primary">
                  <span className="material-symbols-outlined text-xl">add_comment</span>
                </button>
              </div>

              {/* Active Conversation */}
              <div className="flex items-center gap-4 p-4 bg-surface-container-lowest rounded-2xl shadow-sm border border-primary/10 cursor-pointer">
                <div className="w-12 h-12 rounded-full overflow-hidden shrink-0">
                  <img className="w-full h-full object-cover" alt="Bio Lab Group A" src="https://lh3.googleusercontent.com/aida-public/AB6AXuBSKDpQ9AE6MNd18W2ga2P0gmrkAwDKA-0yDEocg0O_akTGA1-JJ6mp_zoIeyJ4CJE1X0OGTV62SAM46Vg0SZWksi5KGX8_72XZGMh55X40MQpbFS2_1q-J38VRQgX71VLHtinf1Sn5nMC0T_NspJimdVqPkb3S31pJNUonf_JAvx7xWtOCUy5MA59dqPa_mmI_mN0YU6qJBJ58pR-Nbc9kM1lzK9lOqWmG1xSDQ9GVgSkGaWkrdwaOVkoES5eekuHAbvMMKvGYyvZG" />
                </div>
                <div className="flex-1 overflow-hidden">
                  <div className="flex justify-between items-center mb-0.5">
                    <span className="font-bold text-sm truncate">Bio Lab Grupo A</span>
                    <span className="text-[10px] text-primary font-bold">14:20</span>
                  </div>
                  <p className="text-xs text-on-surface-variant truncate font-semibold">Alex: ¿Terminaron el diagrama de mitosis?</p>
                </div>
                <div className="w-2.5 h-2.5 bg-primary rounded-full shrink-0"></div>
              </div>

              {[
                { name: 'Prof. Harrison', preview: 'Tu trabajo fue impresionante, ¡bien hecho!', time: '09:15', src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuD5Ma56PWXwOeO5I4fBocnBRKK8BiXwWW81wzRnqlEmVOr37Pgc1l3H0h-QMpcMMmHhDJ2ktJ8AqsxaSZLt2_y-olwjdihkh1JxGVRL8t8SxWsj5bgg6HxmxB8CMW4H9R9ZLfS4R6esMAz0fyXl4w1J_Ft-pSWW_o8DeQ_1vTJNlXC4cQ-g4QJ0EQxafUxo-f_sTj0x5286CiMGFYvXH_1-D4iB7uzVUVd8nJR5im0PoFNt4ki35kQjXJVfDvPzvOq68cv-eHyvb4MN' },
                { name: 'Elena Vance', preview: 'Hey! ¿Vas a la sesión de estudio a las 5?', time: 'Ayer', src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuApISYL_22wjVJeYzCqspv1T7R4KpwD7pOwKW2MtLsA5ovoRM3TgmskH33RyKv3CWLa2QubsYb0uN-izXALyG8CgtNmthOWeIg18Lb4Jc1yjaILjb7Wf6vEIPgmzVXiB9RiL89Ool9J8x6jIPG8giHhWrlfkh-awN2-ghfVsGzDmSlySsW6RVWbX-W0CDDjXgKKjyxBIjPotXA_m1rDEoFUuuljH5UPK73VoJMF2vkIBUESbBAKf2mG7VOSEbIUAuLkaS2nFUnEi1i_' },
                { name: 'Equipo de Fútbol', preview: 'Entrenador: Práctica movida al Campo B hoy.', time: 'Lun', src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCpkUN1tWIXvHTMS_Gyy_hmlS6Jb6BAmD9YQqujJfP9qEsA8X4vBI3nV1PK4F-bvs8ikGvvK33ikmPbthTFgs8zvm04GoM0zP5nU6yiB7kvssDkPSPwRxDV3-WMOCV2r4lmdvynDvBCEKzJFAQHqeh0V5URKmFPUJyzNFpxblL6fdrc3OFOrInMooQpO6TCv8HSBUR4x7wGb-GkLMRMLkq4URogwSFe4T-GV5KYfbEGpVipG3IJxcgRUH6KSAyZ8U-TTPpuWDGu' },
              ].map((conv) => (
                <div key={conv.name} className="flex items-center gap-4 p-4 hover:bg-white/60 rounded-2xl transition-all cursor-pointer">
                  <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 bg-slate-200">
                    <img className="w-full h-full object-cover" alt={conv.name} src={conv.src} />
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <div className="flex justify-between items-center mb-0.5">
                      <span className="font-bold text-sm truncate">{conv.name}</span>
                      <span className="text-[10px] text-slate-400">{conv.time}</span>
                    </div>
                    <p className="text-xs text-slate-500 truncate">{conv.preview}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Right Pane: Active Chat */}
          <section className="hidden md:flex flex-1 flex-col bg-white overflow-hidden">

            {/* Chat Header */}
            <header className="h-20 flex items-center justify-between px-8 bg-white border-b border-surface-container-low shrink-0">
              <div className="flex items-center gap-4">
                <div className="relative">
                  <div className="w-12 h-12 rounded-full bg-secondary-container overflow-hidden">
                    <img className="w-full h-full object-cover" alt="Bio Lab Group A" src="https://lh3.googleusercontent.com/aida-public/AB6AXuDi-UrfmbBvWx7LrnrvvkfBB6H0Dm53xZR8YDHScrrqFpg012zEszs0n5MScj8q6VEt8J89DyFy2YB5yDIX1byuQ0rR7UgLI2nfnYCWcNasHPSFK-Xc9qKvR39XjOLWGjIkX2j2DSVOhOrnKKESgmZKBtvVaIBPR1CS2GkRXSt5rTG_-4pVxk2pvIXF3BTv1K4egoHMktOiDBIN3smcVQnPL6iDJg0W03JUnlv4zioD9bo8u9kVATcYoHb_lD5-SzWsRQPOQqUhXOns" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-tertiary border-4 border-white rounded-full"></div>
                </div>
                <div>
                  <h2 className="font-bold text-lg tracking-tight">Bio Lab Grupo A</h2>
                  <p className="text-xs text-tertiary font-bold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-tertiary rounded-full animate-pulse"></span>
                    4 miembros activos
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button className="w-10 h-10 flex items-center justify-center text-slate-400 hover:bg-slate-50 hover:text-primary rounded-full transition-all">
                  <span className="material-symbols-outlined">videocam</span>
                </button>
                <button className="w-10 h-10 flex items-center justify-center text-slate-400 hover:bg-slate-50 hover:text-primary rounded-full transition-all">
                  <span className="material-symbols-outlined">search</span>
                </button>
                <button className="w-10 h-10 flex items-center justify-center text-slate-400 hover:bg-slate-50 hover:text-primary rounded-full transition-all">
                  <span className="material-symbols-outlined">more_vert</span>
                </button>
              </div>
            </header>

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto p-8 space-y-8 bg-surface/30">

              {/* Date Divider */}
              <div className="flex items-center gap-4">
                <div className="flex-1 h-px bg-surface-container"></div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Hoy, Oct 24</span>
                <div className="flex-1 h-px bg-surface-container"></div>
              </div>

              {/* Message: Alex */}
              <div className="flex items-end gap-3 max-w-[80%]">
                <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-slate-200">
                  <img className="w-full h-full object-cover" alt="Alex J." src="https://lh3.googleusercontent.com/aida-public/AB6AXuDf5nKK7c8BfOiZIW2upVTXgtg8Nz5bzpBTsjH4OaY0UUh8oRXNaA4zGDOWTZa9c6IKC8JxvmQcwPDLLsrIfvImQD1aPHrd430_sQgKJxHVN0RU_KPqThyow45P-rrxUA9pbGYYpcgKYewKMoLS--xVAMyHzJm5gZuESnckbei19ZJQ17aqLZhhP46K66KRAeaPifjOlPChioNKCVbaHM8muW95CNapJNvUzKHa23Xd8XGn4OLC3Jh1ogzbHWSmDpfO5zNhABhJkWYF" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-slate-500 ml-3">Alex J. • 14:02</span>
                  <div className="bg-surface-container-low px-5 py-3 rounded-tr-2xl rounded-tl-2xl rounded-br-2xl text-sm leading-relaxed text-on-surface">
                    ¡Hola a todos! Subí los bocetos iniciales del diagrama de fotosíntesis. ¡Chécalos en los archivos compartidos! 🌿
                  </div>
                </div>
              </div>

              {/* Message: Mia with image */}
              <div className="flex items-end gap-3 max-w-[80%]">
                <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-slate-200">
                  <img className="w-full h-full object-cover" alt="Mia R." src="https://lh3.googleusercontent.com/aida-public/AB6AXuDl9Jglz0GEyOoEjP-RK2nj8N0I5qzdtGzW8sc7uInOLSVfg2cuxbXqtW8q6rEanZh7GYeZkkHaE7t_y9oszWXXT3LwX7MVOB1JKCdcGyXK4yvYda9491fGlN-4NK3mpAhjbPVho6-5hB3iewtOS6R9brvohTEJ_C-hQUWQgmTHE6wiE7iBOCLUnayAlxXWMFbmVT8arDGphNZu9gbO4y5nvg226FDz_or4adU7BHrgZM0pcOaA06bmn6i0NKQ1vGtm0ahPsYIDsU5h" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-slate-500 ml-3">Mia R. • 14:05</span>
                  <div className="bg-surface-container-low px-5 py-3 rounded-tr-2xl rounded-tl-2xl rounded-br-2xl text-sm leading-relaxed text-on-surface">
                    ¡Los veo! Se ven geniales. Agregué algunas etiquetas a la sección del Ciclo de Calvin.
                  </div>
                  <div className="mt-2 w-64 rounded-2xl overflow-hidden border-2 border-surface-container shadow-sm hover:scale-[1.02] transition-transform cursor-zoom-in">
                    <img className="w-full h-40 object-cover" alt="Diagrama Ciclo de Calvin" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAQyt8Q6PlWnQSAVj0b02sBv85bBoLXxUA9x9JQVRM4WHCMBJTrJPliFjwQIjpYJ7xXPsdk4FI98aSOmhZ_G5mreILwR6m78LKunJkrr6hFlD7nZZcbvfYn5i4vCI5KW28Mn6hxIOB0vWvwwjhGtngQIEYASqN-32vpmJPx6F5BuaoCT_57kFJ7T3iBvDAXMkV1CQjphy_O5oz6ZAd2eXpMQ5NvBtLVTjLmq8R1U2vKmLxCJZv_FPY-auSz18g_HgjHxBmQ" />
                  </div>
                </div>
              </div>

              {/* Message: You (sent) */}
              <div className="flex items-end gap-3 max-w-[80%] ml-auto flex-row-reverse">
                <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-primary-container">
                  <img className="w-full h-full object-cover" alt="Tú" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAH3aWxswAHUMJT7da38KdHAfeJeBRb7tuEDIaSODUVo16zVQ9mrF4yTanZ6NLTiVuHD7hp8XULT9Vjm6E0QGuqaEzbf4z3W5xRqCYkRfI0BFD0XVkNfCX5fdK95HgR0jbkz1L1Igsfhi4L3ESFjzmUKAZuQAfjtmIOygYB2H4IIrzaBceinVZK1Zf1yqpFK1uM85Hcmk-qNKThwa1ugUS4rP46HlfoUQtKcTldpKlN6SzyExn1M-uZzSp-Zs5Qw0Od1lTy5TUVRSH9" />
                </div>
                <div className="flex flex-col gap-1 items-end">
                  <span className="text-[10px] font-bold text-primary mr-3">Tú • 14:15</span>
                  <div className="bg-primary text-on-primary px-5 py-3 rounded-tr-2xl rounded-tl-2xl rounded-bl-2xl text-sm shadow-lg shadow-primary/20">
                    Perfecto. Me encargo del formato y preparo la presentación final. ¿Alguien tiene las citas específicas para los resultados del lab?
                  </div>
                </div>
              </div>

              {/* Message: Alex latest */}
              <div className="flex items-end gap-3 max-w-[80%]">
                <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-slate-200">
                  <img className="w-full h-full object-cover" alt="Alex J." src="https://lh3.googleusercontent.com/aida-public/AB6AXuCPa-RzDH0zWFoJ1plE-nLN9a7vutxvMQkWyzgWZMnHG3OFFkI68CCiaLauOyHnSZJdAwspZFjC1cwuk7M20EciNkUFUsdPvTxhb_onGBnn-RVZeQ8nmemhIQ_j1zmxVNlcYT83n66qFYvlJVGyW01ozZRzuoBi4fay7C4mqE91s2pXU2OSCG_7JHvXejFa8zPW99vZTbsoM2C_ZbaoxAxcdBQfokjexFT1-jxAfQ33kyIZVwFgH1XlUVpCJ2pCu1mOjDUleOmEAYoM" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-slate-500 ml-3">Alex J. • 14:20</span>
                  <div className="bg-surface-container-low px-5 py-3 rounded-tr-2xl rounded-tl-2xl rounded-br-2xl text-sm font-semibold text-primary">
                    ¿Terminaron el diagrama de mitosis?
                  </div>
                </div>
              </div>

              {/* Typing Indicator */}
              <div className="flex items-center gap-2 text-slate-400">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce"></span>
                  <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce [animation-delay:0.2s]"></span>
                  <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce [animation-delay:0.4s]"></span>
                </div>
                <span className="text-xs font-medium">Mia está escribiendo...</span>
              </div>
            </div>

            {/* Message Input */}
            <footer className="p-6 bg-white border-t border-surface-container-low shrink-0">
              <div className="flex items-center gap-4 bg-surface-container-low rounded-2xl p-2 transition-all focus-within:ring-2 focus-within:ring-primary/10">
                <button className="p-2 text-slate-400 hover:text-primary transition-colors">
                  <span className="material-symbols-outlined">add_circle</span>
                </button>
                <button className="p-2 text-slate-400 hover:text-primary transition-colors">
                  <span className="material-symbols-outlined">mood</span>
                </button>
                <input
                  className="flex-1 bg-transparent border-none focus:ring-0 text-sm font-medium py-3"
                  placeholder="Escribe un mensaje al Grupo A..."
                  type="text"
                />
                <button className="p-2 text-slate-400 hover:text-primary transition-colors">
                  <span className="material-symbols-outlined">mic</span>
                </button>
                <button className="bg-primary text-on-primary p-3 rounded-xl hover:scale-105 active:scale-95 transition-all shadow-lg shadow-primary/20">
                  <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>send</span>
                </button>
              </div>
            </footer>
          </section>

        </div>
      </div>
    </div>
  )
}
