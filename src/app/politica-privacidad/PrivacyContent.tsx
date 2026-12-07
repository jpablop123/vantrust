"use client";

import Accordion from "@/components/Accordion";
import { SITE } from "@/lib/site";
import { META_PIXEL_ID } from "@/lib/tracking";

// Los textos de Meta solo aparecen si el Pixel está configurado: la política no
// debe anunciar un tratamiento que el sitio no hace.
const META_ACTIVO = !!META_PIXEL_ID;

export default function PrivacyContent() {
  const sections = [
    {
      title: "1. Responsable del Tratamiento de Datos Personales",
      content: (
        <div className="space-y-3">
          <p>
            El responsable del tratamiento de los datos personales recolectados a través de este sitio web es:
          </p>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-gray-100">
                <td className="py-2 font-medium text-primary w-44">Razón Social:</td>
                <td className="py-2">Vantrust Agencia de Seguros LTDA.</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-2 font-medium text-primary">NIT:</td>
                <td className="py-2">902.039.863-0</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-2 font-medium text-primary">Actividad:</td>
                <td className="py-2">Agencia de seguros — intermediación en seguros para personas y empresas</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-2 font-medium text-primary">Domicilio:</td>
                <td className="py-2">Calle 77b No. 59-61, oficina 612, Barranquilla, Colombia</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-2 font-medium text-primary">Correo electrónico:</td>
                <td className="py-2">{SITE.email}</td>
              </tr>
              <tr>
                <td className="py-2 font-medium text-primary">Teléfono:</td>
                <td className="py-2">{SITE.phoneDisplay} · WhatsApp {SITE.whatsappDisplay}</td>
              </tr>
            </tbody>
          </table>
          <p>
            Vantrust actúa como agencia de seguros debidamente inscrita ante la Superintendencia
            Financiera de Colombia en el Registro Único de Intermediarios (RUI), en cumplimiento de lo
            dispuesto en el Estatuto Orgánico del Sistema Financiero y la normativa aplicable a los
            intermediarios de seguros.
          </p>
        </div>
      ),
    },
    {
      title: "2. Marco Legal Aplicable",
      content: (
        <div className="space-y-3">
          <p>
            La presente Política de Tratamiento de Datos Personales se rige por la normativa colombiana
            vigente, en particular:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>Ley 1581 de 2012:</strong> Por la cual se dictan disposiciones generales para la
              protección de datos personales.
            </li>
            <li>
              <strong>Decreto 1377 de 2013:</strong> Por el cual se reglamenta parcialmente la Ley 1581
              de 2012 en lo relacionado con la autorización del titular, políticas de tratamiento,
              ejercicio de derechos y transferencias de datos.
            </li>
            <li>
              <strong>Decreto 1074 de 2015 (Título 2, Parte 2, Libro 2, Capítulo 25 y 26):</strong>{" "}
              Decreto Único Reglamentario del Sector Comercio, Industria y Turismo que compiló las
              disposiciones del Decreto 1377 de 2013.
            </li>
            <li>
              <strong>Ley 527 de 1999:</strong> Sobre comercio electrónico, firmas digitales y mensajes
              de datos.
            </li>
            <li>
              <strong>Ley 1480 de 2011:</strong> Estatuto del Consumidor.
            </li>
            <li>
              <strong>Ley 2300 de 2023:</strong> Por medio de la cual se establecen medidas para la
              protección de los derechos de los consumidores frente a contactos no autorizados
              (&quot;Ley Dejen de Fregar&quot;).
            </li>
            <li>
              <strong>Circular Externa 029 de 2014 de la Superintendencia Financiera de Colombia:</strong>{" "}
              Instrucciones relativas a la administración del riesgo de lavado de activos y financiación
              del terrorismo (SARLAFT/SAGRILAFT) aplicables a intermediarios de seguros.
            </li>
          </ul>
        </div>
      ),
    },
    {
      title: "3. Datos Personales que Recolectamos",
      content: (
        <div className="space-y-3">
          <p>
            Vantrust recolecta los siguientes datos personales según la etapa de interacción con el
            usuario:
          </p>
          <h4 className="font-semibold text-primary mt-4">3.1. Datos de contacto y cotización (formulario web)</h4>
          <ul className="list-disc pl-5 space-y-1">
            <li>Nombre completo</li>
            <li>Número de celular / WhatsApp</li>
            <li>Correo electrónico</li>
            <li>Ciudad de residencia</li>
            <li>Placa del vehículo (cuando el seguro solicitado es vehicular)</li>
            <li>Tipo de seguro de interés (vehículo, salud, vivienda u otro)</li>
            <li>
              Datos propios del seguro que cotizas, según el formulario: número de documento, fecha
              de nacimiento o edad, sexo, profesión, dirección, afiliación a EPS o medicina prepagada,
              valores asegurados, datos del viaje o de la mascota, y datos de las personas que quieras
              incluir (por ejemplo, beneficiarios o viajeros)
            </li>
            <li>
              Datos de la empresa, cuando el seguro es empresarial: razón social, NIT, actividad,
              número de empleados y datos del contrato o de los bienes por asegurar
            </li>
            <li>
              Si pides aviso de renovación: ramo, aseguradora actual y fecha de vencimiento de tu póliza
            </li>
            <li>Horario preferido de contacto</li>
            <li>Mensaje adicional (opcional)</li>
          </ul>
          <p>
            Si incluyes datos de otras personas, declaras que cuentas con su autorización. Los datos de
            niños, niñas y adolescentes solo deben ser entregados por su representante legal y se usan
            únicamente para cotizar o gestionar el seguro, respetando su interés superior y sus derechos
            fundamentales. No estás obligado a entregar datos sensibles (como los de salud): suministrarlos
            es facultativo, y Vantrust te pedirá autorización expresa si llegaran a ser necesarios.
          </p>

          <h4 className="font-semibold text-primary mt-4">3.2. Datos para formalización del seguro</h4>
          <p>
            Cuando el usuario decide formalizar la adquisición de un seguro, se recolectarán adicionalmente:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Número de cédula de ciudadanía o cédula de extranjería</li>
            <li>Fecha de nacimiento</li>
            <li>Dirección de residencia completa</li>
            <li>Información financiera relevante para la póliza</li>
            <li>Datos del vehículo (marca, línea, modelo, cilindraje, clase — cuando aplique)</li>
            <li>Información de beneficiarios (cuando aplique)</li>
            <li>Historial de siniestros previos (cuando aplique)</li>
          </ul>

          <h4 className="font-semibold text-primary mt-4">3.3. Datos de navegación</h4>
          <ul className="list-disc pl-5 space-y-1">
            <li>Dirección IP</li>
            <li>Tipo de navegador y dispositivo, idioma y ubicación aproximada (ciudad o región)</li>
            <li>
              Páginas visitadas, tiempo de permanencia e interacciones con el sitio: inicio de una
              cotización, envío de un formulario (con el tipo de seguro consultado) y clics en WhatsApp o
              llamada
            </li>
            <li>Identificadores de cookies y tecnologías similares (ver sección 11)</li>
            <li>
              Página de origen, página de entrada y parámetros de la campaña por la que llegaste (utm,
              gclid, fbclid)
            </li>
          </ul>
          <h4 className="font-semibold text-primary mt-4">3.4. Si nos escribes por WhatsApp</h4>
          <p>
            Cuando escribes al WhatsApp de Vantrust ({SITE.whatsappDisplay}), recibimos tu nombre de
            perfil, tu número de celular y los mensajes que nos envías. Guardamos una copia de la
            conversación en nuestro sistema interno para atender tu solicitud, asignarla a un asesor y
            hacerle seguimiento. En el primer mensaje te pedimos tu autorización para tratar tus datos
            según esta política; si no la das, solo usamos tus datos para responder lo que preguntaste.
          </p>
          <p>
            Después de enviar un formulario, el sitio también puede ofrecerte el WhatsApp de una asesora
            ({SITE.phoneDisplay}). Esas conversaciones se atienden desde ese teléfono y no se copian de
            forma automática en nuestro sistema interno.
          </p>
        </div>
      ),
    },
    {
      title: "4. Finalidades del Tratamiento",
      content: (
        <div className="space-y-3">
          <p>Los datos personales recolectados serán utilizados para las siguientes finalidades:</p>

          <h4 className="font-semibold text-primary mt-4">4.1. Finalidades principales (necesarias para la prestación del servicio)</h4>
          <ul className="list-disc pl-5 space-y-1">
            <li>Gestionar las solicitudes de cotización de seguros realizadas a través del sitio web.</li>
            <li>Contactar al usuario por los canales autorizados (correo electrónico, WhatsApp, llamada telefónica) para brindar asesoría personalizada sobre los productos de seguros disponibles.</li>
            <li>Comparar y presentar opciones de pólizas de seguros ofrecidas por las aseguradoras aliadas (Bolívar, Sura, AXA, Allianz, entre otras).</li>
            <li>Tramitar la formalización, emisión y administración de pólizas de seguros ante las compañías aseguradoras.</li>
            <li>Verificar la identidad del titular y realizar consultas en listas restrictivas, vinculantes y bases de datos para el cumplimiento de las obligaciones derivadas del Sistema de Autocontrol y Gestión del Riesgo de Lavado de Activos, Financiación del Terrorismo y Financiamiento de la Proliferación de Armas de Destrucción Masiva (SAGRILAFT), conforme a la Circular Externa 029 de la Superintendencia Financiera de Colombia.</li>
            <li>Avisar el vencimiento de la póliza y cotizar su renovación, a quien lo haya solicitado o autorizado.</li>
            <li>Asignar cada solicitud a un asesor, hacerle seguimiento y conservar el historial de atención.</li>
            <li>Dar cumplimiento a obligaciones legales, regulatorias y contractuales.</li>
          </ul>

          <h4 className="font-semibold text-primary mt-4">4.2. Finalidades secundarias (requieren autorización expresa)</h4>
          <ul className="list-disc pl-5 space-y-1">
            <li>Enviar comunicaciones comerciales, promociones y novedades sobre productos de seguros que puedan ser de interés del titular.</li>
            <li>Realizar encuestas de satisfacción y estudios de mercado.</li>
            <li>Elaborar estadísticas de uso del sitio y medir el resultado de las campañas publicitarias, como se explica en la sección 11.</li>
            <li>Compartir datos con aseguradoras aliadas para la elaboración de cotizaciones personalizadas.</li>
          </ul>
        </div>
      ),
    },
    {
      title: "5. Base Legal del Tratamiento",
      content: (
        <div className="space-y-3">
          <p>El tratamiento de datos personales por parte de Vantrust se fundamenta en:</p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>Autorización previa, expresa e informada del titular:</strong> Al marcar la casilla
              de autorización y enviar el formulario, o al responder afirmativamente la solicitud de
              autorización por WhatsApp, el usuario autoriza el tratamiento de sus datos conforme a esta
              política, en los términos del artículo 9 de la Ley 1581 de 2012. Vantrust conserva prueba
              de la autorización con su fecha y hora.
            </li>
            <li>
              <strong>Ejecución de un contrato o medidas precontractuales:</strong> El tratamiento es
              necesario para gestionar la solicitud de cotización y, en su caso, formalizar la póliza
              de seguro solicitada.
            </li>
            <li>
              <strong>Obligación legal:</strong> Vantrust está obligada a verificar la identidad de sus
              clientes y realizar controles SAGRILAFT conforme a la normativa aplicable a intermediarios
              de seguros.
            </li>
            <li>
              <strong>Interés legítimo:</strong> Para garantizar la seguridad del sitio web y prevenir
              actividades fraudulentas.
            </li>
          </ul>
        </div>
      ),
    },
    {
      title: "6. Autorización de Canales de Contacto y Ley 2300 de 2023",
      content: (
        <div className="space-y-3">
          <p>
            En cumplimiento de la <strong>Ley 2300 de 2023</strong> (&quot;Ley Dejen de Fregar&quot;),
            Vantrust informa que:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              Al marcar la casilla de autorización y enviar el formulario, el usuario <strong>autoriza expresamente</strong>{" "}
              a Vantrust para contactarlo a través de los siguientes canales: correo electrónico,
              WhatsApp y llamada telefónica al número celular proporcionado.
            </li>
            <li>
              Los contactos comerciales se realizarán exclusivamente en{" "}
              <strong>horarios hábiles</strong>: de lunes a viernes de 8:00 a.m. a 5:00 p.m.
              (hora colombiana, GMT-5). No se realizarán contactos en sábados, domingos ni festivos,
              salvo solicitud expresa del titular.
            </li>
            <li>
              El usuario podrá revocar la autorización de contacto por cualquier canal específico en
              cualquier momento, sin necesidad de revocar la totalidad del tratamiento de sus datos.
              Para ello, podrá enviar un correo a{" "}
              <strong>{SITE.email}</strong> indicando el canal o canales que desea desactivar.
            </li>
            <li>
              Vantrust atenderá las solicitudes de exclusión en un plazo máximo de{" "}
              <strong>cinco (5) días hábiles</strong> y confirmará al titular por escrito la
              desactivación del canal solicitado.
            </li>
            <li>
              Vantrust no realizará más de <strong>un (1) contacto comercial al día</strong> por cada
              canal autorizado, salvo que el titular lo solicite expresamente o exista una comunicación
              pendiente relacionada con una cotización activa.
            </li>
          </ul>
        </div>
      ),
    },
    {
      title: "7. Derechos del Titular de los Datos",
      content: (
        <div className="space-y-3">
          <p>
            De conformidad con los artículos 8 y 15 de la Ley 1581 de 2012, el titular de los datos
            personales tiene los siguientes derechos:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>Acceso:</strong> Conocer, actualizar y rectificar sus datos personales. El titular
              podrá solicitar en cualquier momento una copia de la información que Vantrust tiene
              almacenada sobre él.
            </li>
            <li>
              <strong>Corrección:</strong> Solicitar la actualización o corrección de datos que resulten
              parciales, inexactos, incompletos, fraccionados o que induzcan a error.
            </li>
            <li>
              <strong>Supresión:</strong> Solicitar la eliminación de sus datos cuando considere que no
              están siendo tratados conforme a los principios, deberes y obligaciones previstas en la
              Ley 1581 de 2012, salvo que exista un deber legal o contractual de conservarlos.
            </li>
            <li>
              <strong>Revocatoria:</strong> Revocar la autorización otorgada para el tratamiento de sus
              datos personales, siempre y cuando no exista un deber legal o contractual que impida su
              eliminación.
            </li>
            <li>
              <strong>Oposición:</strong> Oponerse al tratamiento de sus datos para finalidades
              específicas, en particular las relacionadas con mercadeo y comunicaciones comerciales.
            </li>
            <li>
              <strong>Portabilidad:</strong> Solicitar la entrega de sus datos en un formato
              estructurado, de uso común y lectura mecánica.
            </li>
            <li>
              <strong>Queja ante la SIC:</strong> Presentar quejas ante la Superintendencia de Industria
              y Comercio por presuntas infracciones a la normativa de protección de datos personales,
              previo trámite de consulta o reclamo ante Vantrust.
            </li>
          </ul>

          <h4 className="font-semibold text-primary mt-4">Cómo ejercer sus derechos</h4>
          <p>Para ejercer cualquiera de estos derechos, el titular o su representante legal podrá:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              Enviar un correo electrónico a <strong>{SITE.email}</strong> con el asunto
              &quot;Ejercicio de derechos — [nombre del derecho]&quot;.
            </li>
            <li>
              Escribir al WhatsApp {SITE.whatsappDisplay} indicando su solicitud.
            </li>
          </ul>
          <p>
            La solicitud deberá incluir: (i) nombre completo del titular, (ii) número de cédula,
            (iii) descripción de la solicitud, (iv) dirección de correo electrónico o teléfono para
            recibir respuesta. Si actúa un representante o apoderado, debe acreditar esa calidad.
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>Consultas</strong> (conocer qué datos tenemos y cómo los usamos, artículo 14 de
              la Ley 1581 de 2012): se responden en máximo <strong>diez (10) días hábiles</strong>{" "}
              desde su recibo. Si no es posible, se informa el motivo y la nueva fecha, que no superará
              cinco (5) días hábiles adicionales.
            </li>
            <li>
              <strong>Reclamos</strong> (corrección, actualización, supresión, revocatoria o
              incumplimiento, artículo 15 de la Ley 1581 de 2012): se responden en máximo{" "}
              <strong>quince (15) días hábiles</strong> desde el día siguiente a su recibo. Si no es
              posible, se informa el motivo y la nueva fecha, que no superará ocho (8) días hábiles
              adicionales. Si el reclamo está incompleto, se pedirá completarlo dentro de los cinco (5)
              días siguientes; si pasan dos (2) meses sin que se complete, se entenderá desistido. Mientras
              se tramita, el dato se marcará como «reclamo en trámite».
            </li>
          </ul>
          <p>
            La revocatoria y la supresión no proceden cuando exista un deber legal o contractual de
            conservar los datos (por ejemplo, durante la vigencia de una póliza o por obligaciones
            SAGRILAFT).
          </p>
        </div>
      ),
    },
    {
      title: "8. Tiempo de Conservación de los Datos",
      content: (
        <div className="space-y-3">
          <p>Los datos personales serán conservados durante los siguientes períodos:</p>
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead>
              <tr className="bg-surface">
                <th className="text-left px-4 py-2 font-semibold text-primary">Tipo de dato</th>
                <th className="text-left px-4 py-2 font-semibold text-primary">Período</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-gray-100">
                <td className="px-4 py-2">Datos de cotización (leads)</td>
                <td className="px-4 py-2">Hasta 2 años desde la última interacción, o hasta que el titular solicite su eliminación</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-4 py-2">Datos de pólizas activas</td>
                <td className="px-4 py-2">Durante la vigencia de la póliza y hasta 5 años después de su vencimiento, conforme a la normativa de seguros y SAGRILAFT</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-4 py-2">Datos SAGRILAFT (cédula, validación en listas)</td>
                <td className="px-4 py-2">10 años desde la terminación de la relación comercial, conforme a la Circular 029 de la SFC</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-4 py-2">Conversaciones de WhatsApp con la agencia</td>
                <td className="px-4 py-2">Hasta 2 años desde la última interacción, o hasta que el titular solicite su eliminación</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-4 py-2">Datos de navegación en Google Analytics</td>
                <td className="px-4 py-2">Hasta 14 meses los datos de usuario y de eventos; los informes agregados, que no identifican a la persona, pueden conservarse más tiempo</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-4 py-2">Cookies y datos guardados en el navegador</td>
                <td className="px-4 py-2">Los indicados en la sección 11, o hasta que el usuario los borre</td>
              </tr>
            </tbody>
          </table>
          <p>
            Al vencer los períodos indicados, los datos serán eliminados de forma segura o anonimizados
            de manera que no permitan la identificación del titular.
          </p>
        </div>
      ),
    },
    {
      title: "9. Encargados del Tratamiento y Compartición de Datos",
      content: (
        <div className="space-y-3">
          <p>
            Vantrust podrá compartir los datos personales del titular con las siguientes categorías
            de terceros, en calidad de encargados del tratamiento o en cumplimiento de obligaciones
            legales:
          </p>

          <h4 className="font-semibold text-primary mt-4">9.1. Aseguradoras aliadas</h4>
          <p>
            Los datos del titular podrán ser compartidos con las compañías aseguradoras con las que
            Vantrust tiene convenio de intermediación (incluyendo, de manera enunciativa y no
            limitativa: Seguros Bolívar, Suramericana S.A. (Sura), AXA Colpatria y Allianz Seguros
            S.A.) con el fin de generar cotizaciones comparativas, emitir pólizas y gestionar siniestros.
          </p>

          <h4 className="font-semibold text-primary mt-4">9.2. Proveedores de tecnología</h4>
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead>
              <tr className="bg-surface">
                <th className="text-left px-4 py-2 font-semibold text-primary">Proveedor</th>
                <th className="text-left px-4 py-2 font-semibold text-primary">Finalidad</th>
                <th className="text-left px-4 py-2 font-semibold text-primary">Ubicación</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-gray-100">
                <td className="px-4 py-2">Resend, Inc.</td>
                <td className="px-4 py-2">Envío de correos electrónicos transaccionales y notificaciones al equipo comercial</td>
                <td className="px-4 py-2">Estados Unidos</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-4 py-2">Vercel, Inc.</td>
                <td className="px-4 py-2">Alojamiento del sitio web y métricas agregadas de visitas</td>
                <td className="px-4 py-2">Estados Unidos</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-4 py-2">Meta Platforms, Inc. (WhatsApp Business)</td>
                <td className="px-4 py-2">Canal de WhatsApp de la agencia: recepción y envío de mensajes con los clientes</td>
                <td className="px-4 py-2">Estados Unidos</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-4 py-2">WATI (plataforma de WhatsApp Business API)</td>
                <td className="px-4 py-2">Gestión de las conversaciones de WhatsApp con los clientes y copia de esas conversaciones en el sistema interno de Vantrust</td>
                <td className="px-4 py-2">Internacional (según el proveedor)</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-4 py-2">Supabase, Inc.</td>
                <td className="px-4 py-2">Base de datos del sistema interno: solicitudes, renovaciones, seguimiento y copia de las conversaciones de WhatsApp</td>
                <td className="px-4 py-2">Estados Unidos</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-4 py-2">GitHub, Inc.</td>
                <td className="px-4 py-2">Copias de seguridad cifradas del sistema interno</td>
                <td className="px-4 py-2">Estados Unidos</td>
              </tr>
              {META_ACTIVO && (
                <tr className="border-t border-gray-100">
                  <td className="px-4 py-2">Meta Platforms, Inc. (Pixel y Conversions API)</td>
                  <td className="px-4 py-2">Medición de campañas publicitarias (ver sección 11)</td>
                  <td className="px-4 py-2">Estados Unidos</td>
                </tr>
              )}
              <tr className="border-t border-gray-100">
                <td className="px-4 py-2">Google LLC (Google Analytics y Google Ads)</td>
                <td className="px-4 py-2">Estadísticas de uso del sitio web y medición de campañas publicitarias</td>
                <td className="px-4 py-2">Estados Unidos y otros países donde opera Google</td>
              </tr>
              <tr className="border-t border-gray-100">
                <td className="px-4 py-2">Telegram Messenger Inc.</td>
                <td className="px-4 py-2">Aviso inmediato de nuevas solicitudes al equipo comercial</td>
                <td className="px-4 py-2">Internacional (varios países)</td>
              </tr>
            </tbody>
          </table>

          <h4 className="font-semibold text-primary mt-4">9.3. Autoridades competentes</h4>
          <p>
            Vantrust podrá compartir datos personales con la Superintendencia Financiera de Colombia,
            la Superintendencia de Industria y Comercio, la UIAF (Unidad de Información y Análisis
            Financiero) u otras autoridades cuando exista una obligación legal o requerimiento judicial
            que así lo exija.
          </p>
        </div>
      ),
    },
    {
      title: "10. Transferencias Internacionales de Datos",
      content: (
        <div className="space-y-3">
          <p>
            En desarrollo de las finalidades descritas, los datos personales del titular podrán ser
            transferidos o transmitidos a servidores ubicados en <strong>Estados Unidos de América</strong>{" "}
            y en otros países donde operan los proveedores de tecnología mencionados en la sección
            anterior (Resend, Google, Vercel, Meta, WATI, Supabase, GitHub y Telegram).
          </p>
          <p>
            Estas transferencias se realizan con fundamento en el{" "}
            <strong>artículo 26 de la Ley 1581 de 2012</strong>, dado que:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              El titular ha otorgado su autorización en los términos de la sección 5.
            </li>
            <li>
              Los proveedores cuentan con políticas de protección de datos que garantizan niveles
              adecuados de seguridad, incluyendo cumplimiento de estándares internacionales (SOC 2,
              ISO 27001 y/o equivalentes).
            </li>
            <li>
              El tratamiento que hace cada proveedor se rige por sus condiciones de servicio y de
              tratamiento de datos.
            </li>
          </ul>
        </div>
      ),
    },
    {
      title: "11. Cookies, Medición y Publicidad",
      content: (
        <div className="space-y-3">
          {/* TODO(revisión legal): debe validarlo el área legal antes de pautar. */}
          <p>
            El sitio web usa cookies y almacenamiento del navegador para funcionar, para elaborar
            estadísticas y para saber qué campañas y canales generan solicitudes.
          </p>

          <h4 className="font-semibold text-primary mt-4">11.1. Qué usamos</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-surface">
                  <th className="text-left px-4 py-2 font-semibold text-primary">Tecnología</th>
                  <th className="text-left px-4 py-2 font-semibold text-primary">Para qué</th>
                  <th className="text-left px-4 py-2 font-semibold text-primary">Duración</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-gray-100">
                  <td className="px-4 py-2">Google Analytics 4 (cookies _ga y _ga_*)</td>
                  <td className="px-4 py-2">Distinguir visitantes y sesiones, y elaborar estadísticas de uso</td>
                  <td className="px-4 py-2">Hasta 2 años</td>
                </tr>
                {META_ACTIVO && (
                  <tr className="border-t border-gray-100">
                    <td className="px-4 py-2">Meta Pixel (cookies _fbp y _fbc)</td>
                    <td className="px-4 py-2">Medir visitas y solicitudes originadas en Facebook e Instagram</td>
                    <td className="px-4 py-2">Hasta 90 días</td>
                  </tr>
                )}
                <tr className="border-t border-gray-100">
                  <td className="px-4 py-2">Vercel Web Analytics</td>
                  <td className="px-4 py-2">Métricas agregadas de visitas, sin cookies</td>
                  <td className="px-4 py-2">No guarda datos en tu navegador</td>
                </tr>
                <tr className="border-t border-gray-100">
                  <td className="px-4 py-2">Almacenamiento local (vt-atribucion y vt-primer-toque)</td>
                  <td className="px-4 py-2">Recordar la campaña o el canal de tu primera visita y la página por la que entraste, para asociarlos a tu solicitud</td>
                  <td className="px-4 py-2">Hasta que borres los datos del sitio</td>
                </tr>
                <tr className="border-t border-gray-100">
                  <td className="px-4 py-2">Almacenamiento de sesión</td>
                  <td className="px-4 py-2">Recordar, mientras navegas, los datos de la solicitud que acabas de enviar</td>
                  <td className="px-4 py-2">Hasta que cierres la pestaña</td>
                </tr>
                <tr className="border-t border-gray-100">
                  <td className="px-4 py-2">Cookies de sesión del sistema interno</td>
                  <td className="px-4 py-2">Acceso del personal de Vantrust; no se usan con los visitantes</td>
                  <td className="px-4 py-2">Según la sesión del usuario interno</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h4 className="font-semibold text-primary mt-4">11.2. Google Analytics y Google Ads</h4>
          <p>
            Google Analytics recibe las páginas que visitas y las interacciones descritas en la sección
            3.3. Vantrust no incluye en los eventos que le envía tu nombre, teléfono, correo, placa ni
            número de documento. Si llegas por un anuncio de Google, los datos de medición, incluido el
            identificador del clic (gclid), pueden usarse en Google Ads para saber qué anuncio originó la
            solicitud. Puedes consultar{" "}
            <a
              href="https://policies.google.com/technologies/partner-sites?hl=es"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent hover:underline font-medium"
            >
              cómo usa Google los datos de los sitios que utilizan sus servicios
            </a>
            .
          </p>

          {META_ACTIVO && (
            <>
              <h4 className="font-semibold text-primary mt-4">11.3. Meta Pixel y Conversions API</h4>
              <p>
                Miden las visitas y las solicitudes originadas en anuncios de Facebook e Instagram.
                Cuando envías un formulario, tu teléfono, correo, nombre y ciudad se comparten con Meta
                Platforms, Inc. transformados con hash SHA-256, junto con tu dirección IP, los datos de
                tu navegador, los identificadores de Meta y el tipo de seguro consultado, para atribuir
                la solicitud a la campaña correspondiente.
              </p>
            </>
          )}

          <h4 className="font-semibold text-primary mt-4">Cómo oponerte o desactivarlas</h4>
          <ul className="list-disc pl-5 space-y-1">
            <li>Borra o bloquea las cookies y los datos del sitio en la configuración de tu navegador.</li>
            <li>
              Instala el{" "}
              <a
                href="https://tools.google.com/dlpage/gaoptout?hl=es"
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:underline font-medium"
              >
                complemento de inhabilitación de Google Analytics
              </a>
              .
            </li>
            <li>
              Ajusta los anuncios que ves en{" "}
              <a
                href="https://myadcenter.google.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:underline font-medium"
              >
                Mi Centro de Anuncios de Google
              </a>
              .
            </li>
            <li>Escríbenos a <strong>{SITE.email}</strong> para ejercer los derechos de la sección 7.</li>
          </ul>
          <p>Puedes cotizar y usar el sitio aunque bloquees las cookies de medición.</p>
        </div>
      ),
    },
    {
      title: "12. SAGRILAFT — Prevención de Lavado de Activos",
      content: (
        <div className="space-y-3">
          <p>
            En cumplimiento de la <strong>Circular Externa 029 de 2014</strong> de la Superintendencia
            Financiera de Colombia y las disposiciones aplicables a intermediarios de seguros, Vantrust
            informa que:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              Los datos personales recolectados, en particular el número de cédula de ciudadanía o
              extranjería, podrán ser utilizados para realizar <strong>verificación de identidad</strong>{" "}
              y <strong>consulta en listas restrictivas, vinculantes y de control</strong>, incluyendo
              las listas OFAC (Office of Foreign Assets Control), listas de las Naciones Unidas,
              listados nacionales de la UIAF y cualquier otra lista que la normativa exija consultar.
            </li>
            <li>
              Vantrust se reserva el derecho de declinar o terminar una relación comercial cuando el
              resultado de las verificaciones SAGRILAFT arroje alertas que impidan continuar con la
              gestión del seguro, conforme a las políticas internas de administración de riesgos.
            </li>
            <li>
              Los registros derivados de las verificaciones SAGRILAFT serán conservados por un período
              mínimo de <strong>diez (10) años</strong>, contados a partir de la última transacción
              realizada o la terminación de la relación comercial, lo que ocurra después.
            </li>
          </ul>
        </div>
      ),
    },
    {
      title: "13. Medidas de Seguridad",
      content: (
        <div className="space-y-3">
          <p>
            Vantrust implementa medidas de seguridad técnicas, administrativas y físicas razonables
            para proteger los datos personales contra acceso no autorizado, pérdida, alteración o
            destrucción, incluyendo:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Comunicaciones cifradas mediante protocolo HTTPS/TLS.</li>
            <li>Acceso restringido a bases de datos mediante credenciales seguras.</li>
            <li>Almacenamiento de datos en proveedores con certificaciones de seguridad (SOC 2, ISO 27001).</li>
            <li>Capacitación del personal en materia de protección de datos personales.</li>
            <li>Revisión periódica de las medidas de seguridad implementadas.</li>
          </ul>
        </div>
      ),
    },
    {
      title: "14. Vigencia y Actualizaciones de la Política",
      content: (
        <div className="space-y-3">
          <p>
            La presente Política de Privacidad entra en vigor a partir de su publicación en el sitio
            web de Vantrust y permanecerá vigente mientras Vantrust continúe realizando actividades
            de tratamiento de datos personales.
          </p>
          <p>
            Las bases de datos de Vantrust (solicitudes de cotización, clientes, renovaciones y
            conversaciones de WhatsApp) estarán vigentes mientras Vantrust desarrolle su actividad de
            intermediación de seguros. Cada dato se conserva durante los plazos de la sección 8.
          </p>
          <p>
            Vantrust se reserva el derecho de modificar esta política en cualquier momento. Las
            modificaciones sustanciales serán comunicadas a los titulares a través de:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Publicación en el sitio web con indicación de la fecha de última actualización.</li>
            <li>Notificación por correo electrónico cuando los cambios afecten significativamente el tratamiento de datos.</li>
          </ul>
          <p>
            El uso continuado del sitio web después de la publicación de cambios se entenderá como
            aceptación de la política actualizada.
          </p>
          <p className="mt-4 font-semibold text-primary">
            Fecha de última actualización: Diciembre 2026
          </p>
        </div>
      ),
    },
    {
      title: "15. Área Responsable de la Atención de Peticiones, Consultas y Reclamos",
      content: (
        <div className="space-y-3">
          {/* TODO(revisión legal): confirmar el cargo o persona designada y la inscripción de las
              bases en el RNBD de la SIC, si aplica. */}
          <p>
            La <strong>Coordinación de Vantrust</strong> es el área responsable de atender las
            peticiones, consultas y reclamos sobre el tratamiento de datos personales. El titular
            podrá contactarla a través de:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong>Correo electrónico:</strong> {SITE.email}</li>
            <li><strong>WhatsApp:</strong> {SITE.whatsappDisplay}</li>
            <li><strong>Dirección:</strong> Calle 77b No. 59-61, oficina 612, Barranquilla, Colombia</li>
          </ul>
          <p>
            Si el titular considera que Vantrust no ha atendido adecuadamente su solicitud, podrá
            acudir ante la <strong>Superintendencia de Industria y Comercio</strong> (Delegatura para
            la Protección de Datos Personales) para presentar la queja correspondiente.
          </p>
        </div>
      ),
    },
  ];

  return <Accordion items={sections} defaultOpen={0} />;
}
