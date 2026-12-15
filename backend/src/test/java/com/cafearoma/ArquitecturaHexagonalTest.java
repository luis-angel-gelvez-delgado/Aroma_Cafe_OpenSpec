package com.cafearoma;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;

/** Los paquetes empiezan vacíos, por eso las reglas admiten conjuntos vacíos. */
class ArquitecturaHexagonalTest {

    private static final JavaClasses CLASES = new ClassFileImporter()
            .withImportOption(new ImportOption.DoNotIncludeTests())
            .importPackages("com.cafearoma");

    @Test
    void elDominioNoDependeDeSpringNiDeJpa() {
        noClasses().that().resideInAPackage("com.cafearoma.dominio..")
                .should().dependOnClassesThat()
                .resideInAnyPackage("org.springframework..", "jakarta.persistence..")
                .allowEmptyShould(true)
                .check(CLASES);
    }

    @Test
    void elDominioNoDependeDeLasOtrasCapas() {
        noClasses().that().resideInAPackage("com.cafearoma.dominio..")
                .should().dependOnClassesThat()
                .resideInAnyPackage(
                        "com.cafearoma.aplicacion..",
                        "com.cafearoma.adaptador..",
                        "com.cafearoma.configuracion..")
                .allowEmptyShould(true)
                .check(CLASES);
    }

    @Test
    void laAplicacionNoDependeDeLosAdaptadores() {
        noClasses().that().resideInAPackage("com.cafearoma.aplicacion..")
                .should().dependOnClassesThat()
                .resideInAPackage("com.cafearoma.adaptador..")
                .allowEmptyShould(true)
                .check(CLASES);
    }
}
