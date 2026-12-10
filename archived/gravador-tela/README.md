# Gravador de Tela (Android)

App nativo de gravação de tela, **exclusivo para Android** (Android 10 ou mais novo). Projeto pessoal:
fica arquivado e **não aparece no menu** do repositório — o que interessa é o APK.

**APK pronto:** [`apk/GravadorDeTela.apk`](apk/GravadorDeTela.apk)

## Instalar

1. Copie o `GravadorDeTela.apk` para o celular (ou baixe pelo GitHub no próprio aparelho).
2. Abra o arquivo e permita "Instalar apps desconhecidos" para o navegador/gerenciador de arquivos quando o Android pedir.
3. Na primeira gravação o app pede: microfone (se a fonte de áudio usar som), notificações e a permissão de captura de tela do sistema.
   Para o menu flutuante ele pede "Sobrepor a outros apps".

> O APK é assinado com uma chave de depuração gerada na hora da compilação. Se uma versão futura for compilada
> em outra máquina, o Android pode recusar a atualização por assinatura diferente: basta desinstalar e instalar de novo
> (as gravações ficam na galeria e não são apagadas).

## Recursos

**Vídeo / qualidade de imagem**
- Resolução: nativa, 1440p, 1080p, 720p, 540p, 480p ou 360p (ajustada ao que o codificador do aparelho suporta).
- Taxa de quadros: 15 a 120 fps (telas de 90/120 Hz são limitadas ao valor escolhido).
- Bitrate: automático ou de 1 a 50 Mbps.
- Codificador H.264 (compatível) ou H.265/HEVC (arquivos menores), com volta automática para H.264.
- Orientação automática, retrato ou paisagem.
- **Girar o celular durante a gravação (orientação automática):** um MP4 não pode mudar de tamanho no meio do
  arquivo, então, por padrão, cada vez que a orientação muda o app fecha o arquivo atual e continua numa **nova parte
  em tela cheia** na orientação nova (`Gravacao_…mp4`, `Gravacao_…_parte2.mp4`, …). Assim o vídeo nunca fica pequeno
  e pixelado no meio de bordas pretas. O áudio segue sem interrupção entre as partes, e a notificação final
  compartilha todas de uma vez. Quem preferir um arquivo só pode escolher "Manter um arquivo só (com bordas pretas)".

**Áudio**
- Fonte: sem áudio, microfone, áudio interno (sons do aparelho) ou áudio interno + microfone mixados.
- Volume separado do microfone (0–300%) e do áudio interno (0–200%).
- 44,1 ou 48 kHz, mono ou estéreo, AAC de 64 a 320 kbps.
- Redução de ruído do microfone (usa o supressor de ruído do aparelho, quando existe).
- Observação: alguns apps bloqueiam a captura do áudio interno (chamadas, certos streamings); nesses casos o som deles sai mudo.

**Menu flutuante**
- Botão arrastável que encaixa na borda; toque para abrir o menu: gravar/parar, pausar/retomar, ocultar, abrir o app, fechar.
- Mostra a contagem regressiva e o tempo de gravação.
- **Invisível:** opacidade de 0 a 100% — em 0 o botão some do vídeo e da tela, mas continua tocável no mesmo lugar.
- Opção de **ocultar durante a gravação** e botão de **ocultar** por completo (volta pela notificação).
- Tamanho pequeno, médio ou grande.

**Gravação**
- Pausar e retomar (um único arquivo, sem cortes no áudio/vídeo).
- Contagem regressiva de 0, 3, 5 ou 10 s.
- Parar ao desligar a tela (opcional).
- Notificação com cronômetro e botões Pausar/Retomar/Parar.
- Bloco **"Gravar tela"** para as Configurações Rápidas (inicia/para sem abrir o app).
- Vídeos MP4 salvos em `Filmes/GravadorDeTela`, visíveis na galeria; notificação "Gravação salva" com Compartilhar.
- Tela **Minhas gravações**: miniaturas, duração, tamanho; tocar, compartilhar e excluir.

## Como funciona

- `ScreenRecorderEngine.kt` — MediaProjection → VirtualDisplay → MediaCodec (superfície de entrada) para o vídeo;
  AudioRecord do microfone e/ou `AudioPlaybackCaptureConfiguration` (áudio interno), mixados com ganho e limitação,
  → AAC; tudo gravado num MP4 com MediaMuxer. A pausa descarta amostras e desloca os carimbos de tempo; na retomada
  pede um quadro-chave. Ao girar, `rotate()` cria um codificador novo do tamanho da nova orientação, troca a
  superfície do VirtualDisplay (`resize` + `setSurface`) e passa a escrever num novo MP4, sem refazer a captura.
- `RecorderService.kt` — serviço em primeiro plano (`mediaProjection|microphone`), contagem regressiva, notificação,
  gravação no MediaStore. Detecta a rotação com `DisplayListener` (e uma verificação a cada 1 s como reserva) numa
  thread própria, para não depender da thread principal.
- `FloatingService.kt` — botão flutuante (sobreposição) com o menu.
- `ProjectionActivity.kt` — tela invisível que pede permissões e o consentimento de captura.
- `MainActivity.kt` / `Ui.kt` — configurações (interface feita em código, sem bibliotecas).
- `RecordingsActivity.kt` — lista de gravações. `RecordTileService.kt` — bloco das Configurações Rápidas.

Sem dependências externas (só o SDK do Android e a biblioteca padrão do Kotlin). minSdk 29, targetSdk 35.

## Compilar

Requer JDK 17+ e o Android SDK (plataforma 35, build-tools 35).

```sh
echo "sdk.dir=/caminho/para/android-sdk" > local.properties
./gradlew assembleRelease
cp app/build/outputs/apk/release/app-release.apk apk/GravadorDeTela.apk
```

Para assinar com uma chave própria (e poder atualizar sem desinstalar), defina `GRAVADOR_KEYSTORE`,
`GRAVADOR_KEYSTORE_PASSWORD`, `GRAVADOR_KEY_ALIAS` e `GRAVADOR_KEY_PASSWORD` antes de compilar.
Não coloque a keystore no repositório (ele é público).
