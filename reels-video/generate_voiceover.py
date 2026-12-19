import asyncio
import os
import edge_tts

TEXT = (
    "Okulumuzu sıfırdan 3D oyuna çevirdim! "
    "6-G sınıfından Komagene'ye, Kardeş Payı'nda noodle yapmaktan görevlere kadar her şey var! "
    "Arada Enes Batur bile geliyor ama dikkat et, müdür yakalamasın! "
    "İndirme yok, tamamen bedava! "
    "Hemen hasansukrann nokta netlify nokta app adresine gir, bahçede buluşalım!"
)

OUT_PATH = os.path.join(os.path.dirname(__file__), "public", "audio", "voiceover.mp3")

async def main() -> None:
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    communicate = edge_tts.Communicate(TEXT, voice="tr-TR-AhmetNeural", rate="+10%")
    await communicate.save(OUT_PATH)
    print(f"Saved voiceover: {OUT_PATH} ({os.path.getsize(OUT_PATH)} bytes)")

if __name__ == "__main__":
    asyncio.run(main())
