import React from 'react';
import { Link } from 'react-router-dom';

const PrivacyPolicyPage = () => (
    <article>
        <section className="main-col">
            <h1 className="h2">Polityka Prywatności i Informacja o Przetwarzaniu Danych Osobowych</h1>
            <p>
                Informacja dotycząca przetwarzania danych osobowych na podstawie przepisów Rozporządzenia
                Parlamentu Europejskiego i Rady (UE) 2016/679 z dnia 27 kwietnia 2016 roku w sprawie ochrony
                osób fizycznych w związku z przetwarzaniem danych osobowych i w sprawie swobodnego przepływu
                takich danych oraz uchylenia dyrektywy 95/46/WE (dalej: „Rozporządzenie”).
            </p>

            <h2 className="h3">1. Administrator danych osobowych</h2>
            <p>
                Administratorem danych osobowych jest <strong>Politechnika Poznańska</strong> z siedzibą przy
                ul. Jacka Rychlewskiego 1, 60-965 Poznań, e-mail:{' '}
                <a href="mailto:biuro.rektora@put.poznan.pl">biuro.rektora@put.poznan.pl</a>,
                telefon: <a href="tel:+48616653639">61 665 36 39</a>.
            </p>

            <h2 className="h3">2. Inspektor Ochrony Danych</h2>
            <p>
                Administrator wyznaczył Inspektora Ochrony Danych, który nadzoruje prawidłowość przetwarzania
                danych osobowych. Z Inspektorem Ochrony Danych można kontaktować się mailowo pod adresem:{' '}
                <a href="mailto:iod@put.poznan.pl">iod@put.poznan.pl</a>.
            </p>

            <h2 className="h3">3. Cele i podstawy przetwarzania</h2>
            <p>Państwa dane osobowe przetwarzane są w następujących celach:</p>
            <ul>
                <li>
                    <strong>Rejestracja i zarządzanie kontami użytkowników</strong> – umożliwienie zakładania
                    kont, uwierzytelniania użytkowników i zarządzania dostępem do funkcji platformy
                    (art. 6 ust. 1 lit. b Rozporządzenia).
                </li>
                <li>
                    <strong>Zapewnienie możliwości współtworzenia bazy danych</strong> – umożliwienie
                    uprawnionym użytkownikom wprowadzania, uzupełniania, aktualizowania i weryfikowania
                    informacji o budynkach oraz strukturze przestrzennej miast (art. 6 ust. 1 lit. e Rozporządzenia).
                </li>
                <li>
                    <strong>Zapewnienie bezpieczeństwa i prawidłowego funkcjonowania platformy</strong> –
                    wykrywanie nadużyć, zapobieganie nieuprawnionemu dostępowi, prowadzenie rejestru zdarzeń
                    bezpieczeństwa oraz diagnozowanie błędów technicznych (art. 6 ust. 1 lit. f Rozporządzenia).
                </li>
                <li>
                    <strong>Obsługa zgłoszeń i komunikacja z użytkownikami</strong> – udzielanie odpowiedzi na
                    pytania, rozpatrywanie zgłoszeń oraz wyjaśnianie problemów związanych z funkcjonowaniem
                    platformy (art. 6 ust. 1 lit. f lub lit. b Rozporządzenia).
                </li>
                <li>
                    <strong>Analiza wykorzystania i doskonalenie platformy</strong> – ocena sposobu korzystania
                    z systemu oraz rozwijanie jego funkcjonalności, o ile wiąże się to z przetwarzaniem danych
                    osobowych.
                </li>
                <li>
                    <strong>Prowadzenie działalności badawczej</strong> – analiza sposobów współtworzenia
                    i wykorzystywania danych o środowisku zabudowanym, w zakresie, w jakim cele badawcze
                    wymagają przetwarzania danych osobowych (art. 6 ust. 1 lit. e Rozporządzenia).
                </li>
            </ul>
            <p>
                Podanie adresu e-mail i nazwy użytkownika jest dobrowolne, jednak niezbędne do założenia konta
                oraz edytowania i weryfikowania danych o budynkach. Przeglądanie mapy jest dostępne bez rejestracji.
            </p>
            <p>
                Państwa dane nie będą przetwarzane w sposób zautomatyzowany w celu podejmowania decyzji
                wywołujących skutki prawne, w tym nie podlegają profilowaniu.
            </p>

            <h2 className="h3">4. Odbiorcy danych</h2>
            <p>Odbiorcami Państwa danych mogą być:</p>
            <ul>
                <li>
                    <strong>Podmioty świadczące usługi informatyczne</strong> – dostawcy hostingu, serwerów,
                    baz danych, usług utrzymania i rozwoju platformy oraz wsparcia technicznego, w zakresie
                    niezbędnym do świadczenia tych usług.
                </li>
                <li>
                    <strong>Podmioty współpracujące przy realizacji projektu</strong> – instytucje naukowe
                    i partnerzy projektowi, jeżeli uczestniczą w realizacji określonych zadań i mają
                    uzasadnioną potrzebę dostępu do danych.
                </li>
                <li>
                    <strong>Podmioty uprawnione na podstawie przepisów prawa</strong> – w zakresie i na
                    zasadach określonych w obowiązujących przepisach.
                </li>
            </ul>

            <h2 className="h3">5. Okres przechowywania danych i pseudonimizacja</h2>
            <p>
                Państwa dane osobowe będą przetwarzane przez okres niezbędny do realizacji celów wskazanych
                w pkt 3, a w szczególności przez czas wskazany w przepisach obowiązującego prawa lub przez
                okres realizacji projektu. Konta nieaktywne przez ponad 1 rok podlegają tymczasowej blokadzie
                (z możliwością odblokowania przez reset hasła), a po dłuższym okresie bezczynności – trwałej
                anonimizacji.
            </p>
            <p>
                W publicznej historii zmian budynków oraz w publicznym rankingu aktywności nie wyświetlamy
                adresów e-mail ani jawnych loginów użytkowników – wkład prezentowany jest pod pseudonimem
                technicznym (np. <code>Użytkownik #a1b2c3d4</code>).
            </p>

            <h2 className="h3">6. Prawa osób, których dane dotyczą</h2>
            <p>W związku z przetwarzaniem Państwa danych osobowych przysługują Państwu następujące uprawnienia:</p>
            <ul>
                <li>
                    <strong>Prawo dostępu</strong> – uzyskanie potwierdzenia, czy przetwarzane są dane osobowe,
                    oraz uzyskanie ich kopii wraz z informacjami o celach i okresie przetwarzania.
                </li>
                <li>
                    <strong>Prawo do usunięcia danych („bycia zapomnianym”)</strong> – żądanie usunięcia danych
                    osobowych oraz poinformowania innych administratorów w przypadku ich upublicznienia.
                    Z uwagi na art. 17 ust. 3 lit. d Rozporządzenia (cele badań naukowych i statystycznych),
                    w razie usunięcia konta w panelu <Link to="/my-account.html">Moje konto</Link> administrator
                    dokonuje trwałej i nieodwracalnej anonimizacji danych identyfikujących użytkownika (adres
                    e-mail, login, skrót hasła, identyfikatory techniczne), natomiast wprowadzony wkład
                    merytoryczny o budynkach pozostaje w zanonimizowanej bazie badawczej.
                </li>
                <li>
                    <strong>Prawo do przenoszenia danych</strong> – otrzymanie dostarczonych danych w
                    ustrukturyzowanym formacie nadającym się do odczytu maszynowego oraz ich przesłanie innemu
                    administratorowi (gdy przetwarzanie odbywa się na podstawie zgody lub umowy w sposób
                    zautomatyzowany).
                </li>
                <li>
                    <strong>Prawo do ograniczenia przetwarzania</strong> – ograniczenie przetwarzania wyłącznie
                    do przechowywania danych w przypadkach przewidzianych przepisami.
                </li>
                <li>
                    <strong>Prawo do sprostowania</strong> – żądanie niezwłocznego sprostowania nieprawidłowych
                    danych lub uzupełnienia danych niekompletnych.
                </li>
                <li>
                    <strong>Prawo do sprzeciwu</strong> – wniesienie sprzeciwu wobec przetwarzania opartego na
                    uzasadnionym interesie administratora.
                </li>
                <li>
                    <strong>Prawo do wycofania zgody</strong> – wycofanie zgody w dowolnym momencie bez wpływu
                    na zgodność z prawem przetwarzania sprzed jej cofnięcia.
                </li>
                <li>
                    <strong>Prawo wniesienia skargi</strong> – złożenie skargi do Prezesa Urzędu Ochrony Danych
                    Osobowych (PUODO).
                </li>
            </ul>

            <h2 id="cookies" className="h3">7. Pliki cookies (ciasteczka)</h2>
            <p>
                Platforma Colouring Poland wykorzystuje <strong>wyłącznie niezbędne, techniczne pliki cookies</strong>{' '}
                służące do utrzymania bezpiecznej sesji zalogowanego użytkownika (<code>cp.session</code>) oraz
                ochrony formularzy przed atakami typu CSRF (<code>cp.csrf</code>).
            </p>
            <p>
                Serwis nie stosuje plików cookies reklamowych, marketingowych ani zewnętrznych skryptów
                śledzących. Zamknięcie paska informacyjnego o ciasteczkach zapisywane jest lokalnie
                w pamięci przeglądarki (<code>localStorage</code>).
            </p>

            <h2 id="incidents" className="h3">8. Zgłaszanie incydentów bezpieczeństwa</h2>
            <p>
                W przypadku zauważenia nieprawidłowości w działaniu platformy, podejrzenia nieuprawnionego
                dostępu do konta, phishingu lub naruszenia bezpieczeństwa danych prosimy o niezwłoczne zgłoszenie
                poprzez:
            </p>
            <ul>
                <li>system zgłoszeń: <a href="https://pomoc.put.poznan.pl">pomoc.put.poznan.pl</a></li>
                <li>pocztę e-mail: <a href="mailto:pomoc@put.poznan.pl">pomoc@put.poznan.pl</a></li>
                <li>telefon: <a href="tel:+48616636111">61 663 6111</a></li>
                <li>
                    w sprawach ochrony danych osobowych również:{' '}
                    <a href="mailto:iod@put.poznan.pl">iod@put.poznan.pl</a>
                </li>
            </ul>
            <p>
                W zgłoszeniu prosimy podać: (1) datę i godzinę zdarzenia, (2) adres strony lub opis wykonywanej
                czynności, (3) zwięzły opis objawów lub nieprawidłowości, (4) informację, czy dotyczy to
                konkretnego konta lub rekordu, (5) ewentualny komunikat błędu oraz (6) dane kontaktowe
                zgłaszającego (nigdy nie należy przesyłać w zgłoszeniu swojego hasła).
            </p>
        </section>
    </article>
);

export default PrivacyPolicyPage;
