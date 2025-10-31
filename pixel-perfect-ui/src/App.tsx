import { useEffect, useMemo, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import './App.css'

type ImplementationSource = 'url' | 'screenshot' | 'html'
type ComparisonChannel = 'visual' | 'layout' | 'styles'

interface ComparisonTargets {
  visual: boolean
  layout: boolean
  styles: boolean
}

interface ComparisonConfig {
  figmaUrl: string
  figmaFileKey: string
  figmaNodeId: string
  figmaToken: string
  implementationSource: ImplementationSource
  implementationUrl: string
  implementationScreenshot: File | null
  htmlMarkup: string
  viewportWidth: number
  viewportHeight: number
  tolerance: number
  targets: ComparisonTargets
  notes: string
}

interface ComparisonResult {
  status: 'pending' | 'success' | 'error'
  diffPercentage: number
  layoutFindings: number
  styleAlerts: number
  summary: string
  highlights: string[]
  previewUrl?: string
}

const comparisonChannelCopy: Record<ComparisonChannel, { title: string; description: string }> = {
  visual: {
    title: 'Diff visual',
    description: 'Compara pixeles entre la referencia de Figma y la captura renderizada.'
  },
  layout: {
    title: 'Estructura & spacing',
    description: 'Evalua alineaciones, spacing y proporciones clave en el layout.'
  },
  styles: {
    title: 'Tokens & estilos',
    description: 'Chequea tipografias, colores y tokens declarados versus el DOM real.'
  }
}

const initialConfig: ComparisonConfig = {
  figmaUrl: '',
  figmaFileKey: '',
  figmaNodeId: '',
  figmaToken: '',
  implementationSource: 'url',
  implementationUrl: '',
  implementationScreenshot: null,
  htmlMarkup: '',
  viewportWidth: 390,
  viewportHeight: 844,
  tolerance: 0.35,
  targets: {
    visual: true,
    layout: true,
    styles: true
  },
  notes: ''
}

function extractFigmaInfo(figmaUrl: string): { fileKey: string; nodeId: string } | null {
  try {
    const url = new URL(figmaUrl)
    const segments = url.pathname.split('/').filter(Boolean)
    if (segments.length < 2) {
      return null
    }

    const fileKey = segments[1]
    const nodeIdParam = url.searchParams.get('node-id') ?? url.searchParams.get('node_id')

    if (!fileKey || !nodeIdParam) {
      return null
    }

    return {
      fileKey,
      nodeId: decodeURIComponent(nodeIdParam)
    }
  } catch (error) {
    return null
  }
}

function validateConfig(config: ComparisonConfig): string | null {
  if (!config.figmaFileKey.trim() || !config.figmaNodeId.trim()) {
    return 'No pudimos extraer file key y node id desde la URL de Figma.'
  }

  const targetsEnabled = Object.values(config.targets).some(Boolean)
  if (!targetsEnabled) {
    return 'Activa al menos un tipo de validacion (visual, estructura o estilos).'
  }

  switch (config.implementationSource) {
    case 'url':
      if (!config.implementationUrl.trim()) {
        return 'Ingresa la URL que queres validar.'
      }
      break
    case 'screenshot':
      if (!config.implementationScreenshot) {
        return 'Adjunta una captura para comparar.'
      }
      break
    case 'html':
      if (!config.htmlMarkup.trim()) {
        return 'Pega el HTML + CSS a validar.'
      }
      break
  }

  return null
}

function buildMockResult(config: ComparisonConfig): ComparisonResult {
  const activeTargets = Object.entries(config.targets)
    .filter(([, isActive]) => isActive)
    .map(([key]) => key as ComparisonChannel)

  const normalizedTolerance = Math.max(0.1, Math.min(5, config.tolerance))
  const baseSignal = (config.viewportWidth + config.viewportHeight) / 2000
  const targetFactor = activeTargets.length / 3
  const diffPercentage = Number(
    Math.max(0.12, Math.min(5.6, baseSignal * 0.9 + normalizedTolerance * 0.85 + targetFactor * 0.6)).toFixed(2)
  )

  const layoutFindings = config.targets.layout ? Math.round(Math.max(0, 3 - normalizedTolerance * 4)) : 0
  const styleAlerts = config.targets.styles ? Math.round(Math.max(0, 2 - normalizedTolerance * 2)) : 0

  const highlights: string[] = []
  if (config.targets.visual) {
    highlights.push('Diferencias perceptibles en la hero area (chequear ilustraciones y CTA).')
  }
  if (config.targets.layout) {
    highlights.push('Spacing irregular en cards secundarias; considera tokens de espaciado 16 / 24px.')
  }
  if (config.targets.styles) {
    highlights.push('Tipografia de botones usa peso 500 en vez de 600 definido en tokens.')
  }
  if (config.notes.trim()) {
    highlights.push(`Notas del equipo: ${config.notes.trim()}`)
  }

  const summary = diffPercentage <= normalizedTolerance * 10
    ? 'La vista esta cercana a la referencia, revisa los hallazgos puntuales antes del OK final.'
    : 'Las diferencias superan el umbral deseado; prioriza ajustes previo al handoff.'

  return {
    status: 'success',
    diffPercentage,
    layoutFindings,
    styleAlerts,
    summary,
    highlights
  }
}

function App() {
  const [config, setConfig] = useState<ComparisonConfig>(initialConfig)
  const [result, setResult] = useState<ComparisonResult | null>(null)
  const [isRunning, setIsRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [figmaParseError, setFigmaParseError] = useState<string | null>(null)

  const activeTargets = useMemo(
    () =>
      Object.entries(config.targets)
        .filter(([, enabled]) => enabled)
        .map(([key]) => key as ComparisonChannel),
    [config.targets]
  )

  const handleInputChange = <K extends keyof ComparisonConfig>(key: K, value: ComparisonConfig[K]) => {
    setConfig((prev) => ({
      ...prev,
      [key]: value
    }))
  }

  const handleFigmaUrlChange = (value: string) => {
    const trimmed = value.trim()
    let nextFileKey = ''
    let nextNodeId = ''
    let parseError: string | null = null

    if (trimmed) {
      const extracted = extractFigmaInfo(trimmed)
      if (extracted) {
        nextFileKey = extracted.fileKey
        nextNodeId = extracted.nodeId
      } else {
        parseError = 'Verifica que la URL de Figma tenga file key y node id.'
      }
    }

    setConfig((prev) => ({
      ...prev,
      figmaUrl: value,
      figmaFileKey: nextFileKey,
      figmaNodeId: nextNodeId
    }))

    setFigmaParseError(parseError)
    if (!parseError) {
      setError(null)
    }
  }

  const handleScreenshotChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null
    handleInputChange('implementationScreenshot', file)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!config.figmaUrl.trim()) {
      setError('Ingresa la URL completa del archivo en Figma.')
      return
    }

    if (figmaParseError) {
      setError(figmaParseError)
      return
    }

    const validationError = validateConfig(config)
    if (validationError) {
      setError(validationError)
      return
    }

    setError(null)
    setIsRunning(true)
    setResult(null)

    window.setTimeout(() => {
      const mockResult = buildMockResult(config)
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
        setPreviewUrl(null)
      }
      const nextPreview = config.implementationScreenshot
        ? URL.createObjectURL(config.implementationScreenshot)
        : null
      setPreviewUrl(nextPreview)
      setResult({ ...mockResult, previewUrl: nextPreview ?? undefined })
      setIsRunning(false)
    }, 900)
  }

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  return (
    <div className="app-shell">
      <header className="app-header">
        <p className="eyebrow">Pixel Perfect Toolkit</p>
        <h1>Comparador de handoff</h1>
        <p className="lead">
          Conecta tu frame de Figma con la implementacion real (captura, URL o HTML) y obten una vision rapida de
          que tan alineado esta el resultado antes de marcar el OK de diseno.
        </p>
      </header>

      <main className="workspace">
        <section className="panel form-panel">
          <form onSubmit={handleSubmit} className="form-grid">
            <div className="section">
              <div className="section-header">
                <h2>Referencia de Figma</h2>
                <span className="section-subtitle">Pega el enlace completo del archivo y extraemos los identificadores clave.</span>
              </div>
              <div className="field-grid columns-2">
                <label className="field full">
                  <span>URL completa de Figma</span>
                  <input
                    type="url"
                    placeholder="https://www.figma.com/design/..."
                    value={config.figmaUrl}
                    onChange={(event) => handleFigmaUrlChange(event.target.value)}
                  />
                  {figmaParseError && <p className="field-error">{figmaParseError}</p>}
                </label>
                <label className="field">
                  <span>File key</span>
                  <input
                    type="text"
                    placeholder="Extraido automaticamente"
                    value={config.figmaFileKey}
                    readOnly
                  />
                </label>
                <label className="field">
                  <span>Frame / node ID</span>
                  <input
                    type="text"
                    placeholder="Extraido automaticamente"
                    value={config.figmaNodeId}
                    readOnly
                  />
                </label>
                <label className="field full">
                  <span>Token de acceso (opcional)</span>
                  <input
                    type="password"
                    placeholder="Token personal para exportar la referencia"
                    value={config.figmaToken}
                    onChange={(event) => handleInputChange('figmaToken', event.target.value)}
                  />
                </label>
              </div>
            </div>

            <div className="section">
              <div className="section-header">
                <h2>Implementacion a validar</h2>
                <span className="section-subtitle">Elegi la fuente de la pantalla renderizada que queres contrastar.</span>
              </div>

              <div className="source-toggle">
                <label className={config.implementationSource === 'url' ? 'option active' : 'option'}>
                  <input
                    type="radio"
                    name="implementation-source"
                    value="url"
                    checked={config.implementationSource === 'url'}
                    onChange={() => handleInputChange('implementationSource', 'url')}
                  />
                  URL (Playwright / entorno responsive)
                </label>
                <label className={config.implementationSource === 'screenshot' ? 'option active' : 'option'}>
                  <input
                    type="radio"
                    name="implementation-source"
                    value="screenshot"
                    checked={config.implementationSource === 'screenshot'}
                    onChange={() => handleInputChange('implementationSource', 'screenshot')}
                  />
                  Captura de pantalla
                </label>
                <label className={config.implementationSource === 'html' ? 'option active' : 'option'}>
                  <input
                    type="radio"
                    name="implementation-source"
                    value="html"
                    checked={config.implementationSource === 'html'}
                    onChange={() => handleInputChange('implementationSource', 'html')}
                  />
                  HTML + CSS pegado
                </label>
              </div>

              {config.implementationSource === 'url' && (
                <div className="field-grid columns-2">
                  <label className="field full">
                    <span>URL de staging / QA</span>
                    <input
                      type="url"
                      placeholder="https://qa.miapp.com/pantalla"
                      value={config.implementationUrl}
                      onChange={(event) => handleInputChange('implementationUrl', event.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Viewport ancho (px)</span>
                    <input
                      type="number"
                      min={280}
                      max={1920}
                      value={config.viewportWidth}
                      onChange={(event) => handleInputChange('viewportWidth', Number(event.target.value))}
                    />
                  </label>
                  <label className="field">
                    <span>Viewport alto (px)</span>
                    <input
                      type="number"
                      min={480}
                      max={2000}
                      value={config.viewportHeight}
                      onChange={(event) => handleInputChange('viewportHeight', Number(event.target.value))}
                    />
                  </label>
                </div>
              )}

              {config.implementationSource === 'screenshot' && (
                <div className="field-grid">
                  <label className="field file-field">
                    <span>Carga la captura (PNG o JPG)</span>
                    <input type="file" accept="image/png,image/jpeg" onChange={handleScreenshotChange} />
                    {config.implementationScreenshot && (
                      <p className="helper">Archivo seleccionado: {config.implementationScreenshot.name}</p>
                    )}
                  </label>
                </div>
              )}

              {config.implementationSource === 'html' && (
                <label className="field">
                  <span>Markup analizable</span>
                  <textarea
                    placeholder="Pega aqui el HTML y CSS inlined que queres validar"
                    rows={6}
                    value={config.htmlMarkup}
                    onChange={(event) => handleInputChange('htmlMarkup', event.target.value)}
                  />
                </label>
              )}
            </div>

            <div className="section">
              <div className="section-header">
                <h2>Parametros de comparacion</h2>
                <span className="section-subtitle">Ajusta la sensibilidad y los chequeos que queres ejecutar.</span>
              </div>

              <div className="field-grid columns-2">
                <label className="field">
                  <span>Tolerancia visual (%)</span>
                  <input
                    type="number"
                    min={0.1}
                    max={10}
                    step={0.05}
                    value={config.tolerance}
                    onChange={(event) => handleInputChange('tolerance', Number(event.target.value))}
                  />
                </label>
                <label className="field">
                  <span>Notas para el equipo (opcional)</span>
                  <input
                    type="text"
                    placeholder="Ej: revisar header con prioridad"
                    value={config.notes}
                    onChange={(event) => handleInputChange('notes', event.target.value)}
                  />
                </label>
              </div>

              <fieldset className="targets">
                <legend>Activa los chequeos necesarios</legend>
                <div className="target-grid">
                  {(Object.keys(comparisonChannelCopy) as ComparisonChannel[]).map((channel) => {
                    const copy = comparisonChannelCopy[channel]
                    const isActive = config.targets[channel]
                    return (
                      <label key={channel} className={isActive ? 'target-card active' : 'target-card'}>
                        <input
                          type="checkbox"
                          checked={isActive}
                          onChange={() =>
                            setConfig((prev) => ({
                              ...prev,
                              targets: {
                                ...prev.targets,
                                [channel]: !prev.targets[channel]
                              }
                            }))
                          }
                        />
                        <span className="target-title">{copy.title}</span>
                        <span className="target-description">{copy.description}</span>
                      </label>
                    )
                  })}
                </div>
              </fieldset>
            </div>

            <div className="section">
              <div className="form-actions">
                <button type="submit" className="primary" disabled={isRunning}>
                  {isRunning ? 'Generando comparacion...' : 'Generar comparacion'}
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setConfig(initialConfig)
                    setResult(null)
                    setError(null)
                    if (previewUrl) {
                      URL.revokeObjectURL(previewUrl)
                      setPreviewUrl(null)
                    }
                    setFigmaParseError(null)
                  }}
                  disabled={isRunning}
                >
                  Limpiar
                </button>
              </div>
              {error && <p className="form-error">{error}</p>}
            </div>
          </form>
        </section>

        <section className="panel result-panel">
          <div className="section-header">
            <h2>Resultados de la corrida</h2>
            <span className="section-subtitle">
              Visualiza el diff y las alertas clave para decidir si la entrega esta lista para QA.
            </span>
          </div>

          {!result && !isRunning && (
            <div className="empty-state">
              <h3>Esperando parametros</h3>
              <p>
                Completa la configuracion y ejecuta la comparacion para ver el porcentaje de match, hotspots visuales y
                hallazgos sobre tokens.
              </p>
            </div>
          )}

          {isRunning && (
            <div className="loading-state">
              <div className="spinner" aria-hidden />
              <p>Procesando assets, generando diff y recopilando inspecciones...</p>
            </div>
          )}

          {result && !isRunning && (
            <div className="results-grid">
              <div className="summary-card">
                <p className="status-badge">{result.status === 'success' ? 'Listo para revisar' : 'Pendiente'}</p>
                <h3>{result.summary}</h3>
                <div className="diff-number">
                  <span>{result.diffPercentage}%</span>
                  <small>distancia visual estimada</small>
                </div>
                <ul className="metrics">
                  <li>
                    <strong>{activeTargets.includes('visual') ? 'Incluye diff visual' : 'Diff visual desactivado'}</strong>
                    <span>
                      {activeTargets.includes('visual')
                        ? 'Se genero mapa de calor con hotspots principales.'
                        : 'Activa el comparador visual para detectar cambios perceptibles.'}
                    </span>
                  </li>
                  <li>
                    <strong>
                      {activeTargets.includes('layout')
                        ? `${result.layoutFindings} hallazgos de layout`
                        : 'Layout no evaluado'}
                    </strong>
                    <span>
                      {activeTargets.includes('layout')
                        ? 'Chequeos de spacing y auto-layout derivados de tokens Figma.'
                        : 'Ideal para validar spacing y alineaciones antes del OK.'}
                    </span>
                  </li>
                  <li>
                    <strong>
                      {activeTargets.includes('styles')
                        ? `${result.styleAlerts} alertas de estilos`
                        : 'Tokens no inspeccionados'}
                    </strong>
                    <span>
                      {activeTargets.includes('styles')
                        ? 'Se compararon fuentes, pesos y colores contra el inventario de tokens.'
                        : 'Activa tokens/styles para detectar divergencias de marca.'}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="highlights-card">
                <h4>Highlights</h4>
                <ul>
                  {result.highlights.map((highlight, index) => (
                    <li key={index}>{highlight}</li>
                  ))}
                </ul>

                {result.previewUrl && (
                  <div className="preview">
                    <span>Previsualizacion cargada</span>
                    <img src={result.previewUrl} alt="Captura seleccionada" />
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </main>

      <aside className="panel helper-panel">
        <h2>Tips para integrar el flujo</h2>
        <ul>
          <li>
            Itera una POC rapida: Playwright para capturas + Figma API y guarda assets en S3 o storage temporal.
          </li>
          <li>
            Incorpora un paso de CI que ejecute este diff cada vez que mergean UI critica y notifique en Slack.
          </li>
          <li>
            Refuerza tokens compartidos: exporta variables desde Figma y mapealas a design tokens consumidos por el
            front.
          </li>
          <li>
            Usa este dashboard como guia de conversacion entre UX y dev para priorizar ajustes antes del QA.
          </li>
        </ul>
      </aside>
    </div>
  )
}

export default App
