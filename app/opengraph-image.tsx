import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

const logoData = await readFile(join(process.cwd(), 'public', 'brand', 'chiussi-logo-officiel.png'), 'base64')
const logoSrc = `data:image/png;base64,${logoData}`

export const alt = 'Chiussi Services Numériques — Informatique dans le Golfe de Saint-Tropez'
export const size = { width:1200,height:630 }
export const contentType = 'image/png'
export default function Image() { return new ImageResponse(<div style={{width:'100%',height:'100%',background:'#102938',display:'flex',flexDirection:'column',padding:'68px',color:'#f6f8f7',fontFamily:'sans-serif'}}><div style={{display:'flex',alignItems:'center',gap:24}}><img src={logoSrc} width={112} height={112} style={{borderRadius:22}} /><div style={{display:'flex',fontSize:24,letterSpacing:5,color:'#65dfed'}}>CHIUSSI SERVICES NUMÉRIQUES</div></div><div style={{display:'flex',fontSize:74,letterSpacing:-3,lineHeight:1.1,marginTop:55}}>L’informatique,<br />tout simplement.</div><div style={{display:'flex',fontSize:25,color:'#b6d4da',marginTop:32}}>Dépannage · Wi-Fi · Accompagnement</div><div style={{display:'flex',justifyContent:'space-between',marginTop:'auto',fontSize:22,color:'#65dfed'}}><span>La Garde-Freinet & le Golfe de Saint-Tropez</span><span>06 62 04 38 91</span></div></div>,size) }
