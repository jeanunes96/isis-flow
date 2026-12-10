using Bunit;
using IsisFlow.Domain;
using IsisFlow.UI.Components;
using IsisFlow.UI.Services;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class PhotoEvolutionTests : TestContext
{
    public PhotoEvolutionTests() { Services.AddScoped<ClinicState>(); JSInterop.Mode = JSRuntimeMode.Loose; }
    private static ClinicEntry Photo(string patient, string visit, string kind, string date)
    {
        var result = new ClinicEntry(); result["patient"] = patient; result["appointment"] = visit;
        result["kind"] = kind; result["date"] = date; result["image"] = "data:image/png;base64,AA==";
        return result;
    }
    [Fact]
    public void PairNeverCrossesPatientsOrAppointments()
    {
        var before = Photo("a", "v1", "Antes", "2026-01-01");
        var wrongVisit = Photo("a", "v2", "Depois", "2026-01-03");
        var wrongPatient = Photo("b", "v1", "Depois", "2026-01-03");
        Assert.Null(PhotoEvolution.Pair([before, wrongVisit, wrongPatient]).Before);
        var after = Photo("a", "v1", "Retorno", "2026-01-02");
        var pair = PhotoEvolution.Pair([before, after, wrongVisit, wrongPatient]);
        Assert.Same(before, pair.Before); Assert.Same(after, pair.After);
    }
    [Fact]
    public void FilteringIncludesOnlyTheSelectedVisitAndKeepsUnlinkedSeparate()
    {
        var old = Photo("a", "", "Antes", "2026-01-01");
        var linked = Photo("a", "visit", "Depois", "2026-01-03");
        Assert.Equal([old], PhotoEvolution.ForAppointment([old, linked], "a", ""));
        Assert.Equal([linked], PhotoEvolution.ForAppointment([old, linked], "a", "visit"));
    }
    [Theory]
    [InlineData("FacialMappings", "photo")]
    [InlineData("SignedDocuments", "canonicalPayload")]
    [InlineData("ClinicalRecordRevisions", "attachments")]
    public void ReferencedPhotoCannotBeDeleted(string store, string field)
    {
        var photo = Photo("a", "visit", "Antes", "2026-01-01");
        var record = new ClinicEntry(); record[field] = field == "photo" ? photo.Id : "{\"photo\":\"" + photo.Id + "\"}";
        Assert.Throws<DomainException>(() => PhotoEvolution.EnsureCanDelete(photo, new Dictionary<string, List<ClinicEntry>> { [store] = [record] }));
    }
    [Fact]
    public void UnreferencedPhotoCanBeDeleted() => PhotoEvolution.EnsureCanDelete(Photo("a", "", "Antes", "2026-01-01"), new Dictionary<string, List<ClinicEntry>>());
    [Fact]
    public void PatientHistoryDefaultsToEvolutionWithoutShowingAnotherPatient()
    {
        var state = Services.GetRequiredService<ClinicState>();
        var patient = new ClinicEntry(); patient["name"] = "Paciente fictícia";
        var visit = new ClinicEntry(); visit["patient"] = patient.Id; visit["date"] = "2026-01-01T10:00";
        var other = new ClinicEntry(); other["patient"] = "other"; other["date"] = "2099-02-02T10:00";
        state.Data["Appointments"] = [visit, other];
        var cut = RenderComponent<PatientHistory>(p => p.Add(c => c.Patient, patient));
        Assert.Contains("Evolução por atendimento", cut.Markup);
        Assert.Contains("01/01/2026", cut.Markup); Assert.DoesNotContain("2099", cut.Markup);
    }
    [Fact]
    public void PatientPhotoPanelExposesVisitSelection()
    {
        var cut = RenderComponent<PhotosPanel>(p => p.Add(c => c.PatientId, "patient"));
        Assert.Contains("Atendimento", cut.Markup);
    }
    [Fact]
    public void MissingDevicePhotosShowExplanationWithoutBrokenImagesOrComparison()
    {
        var state = Services.GetRequiredService<ClinicState>();
        var before = Photo("patient", "visit", "Antes", "2026-01-01");
        var after = Photo("patient", "visit", "Depois", "2026-01-02");
        before["image"] = after["image"] = "";
        state.Data["Photos"] = [before, after];
        var cut = RenderComponent<PhotosPanel>(p => p.Add(c => c.PatientId, "patient").Add(c => c.AppointmentId, "visit"));
        Assert.Empty(cut.FindAll("img"));
        Assert.Empty(cut.FindAll(".photo-open"));
        Assert.Contains("somente no aparelho de origem", cut.Markup);
        Assert.Contains("Para comparar, abra o aparelho", cut.Markup);
        var visit = new ClinicEntry { Id = "visit" }; visit["patient"] = "patient"; visit["date"] = "2026-01-01";
        state.Data["Appointments"] = [visit];
        var timeline = RenderComponent<PatientEvolution>(p => p.Add(c => c.PatientId, "patient"));
        Assert.Empty(timeline.FindAll("img"));
        Assert.Contains("somente no aparelho de origem", timeline.Markup);
    }
    [Fact]
    public void UnavailableAttachmentsPreserveTheirNamesAndDisableEditing()
    {
        var record = new ClinicEntry();
        record["localFiles"] = "{\"attachments\":{\"id\":\"local-asset\"}}";
        record["localAttachmentNames"] = "[{\"Name\":\"Exame fictício.pdf\"}]";
        var cut = RenderComponent<ClinicalAttachments>(p => p.Add(c => c.Entry, record));
        Assert.True(cut.Find("input[type=file]").HasAttribute("disabled"));
        Assert.Contains("Exame fictício.pdf", cut.Markup);
        Assert.Contains("somente no aparelho de origem", cut.Markup);
        Assert.DoesNotContain("Nenhum anexo", cut.Markup);
    }
    [Fact]
    public void MissingMapBackgroundCannotBeSilentlyReplacedWithIllustration()
    {
        var state = Services.GetRequiredService<ClinicState>();
        var patient = new ClinicEntry { Id = "patient" }; patient["name"] = "Paciente fictícia";
        var photo = Photo("patient", "", "Antes", "2026-01-01"); photo["image"] = "";
        var map = new ClinicEntry(); map["patient"] = "patient"; map["photo"] = photo.Id; map["geometry"] = "{}";
        state.Data["Patients"] = [patient]; state.Data["Photos"] = [photo]; state.Data["FacialMappings"] = [map];
        var cut = RenderComponent<MappingPanel>();
        cut.Find("select[aria-label=Paciente]").Change("patient");
        Assert.Contains("Imagem do mapa disponível somente", cut.Markup);
        Assert.True(cut.FindAll("button").Single(button => button.TextContent == "Abrir cópia para novo registro").HasAttribute("disabled"));
        Assert.Empty(cut.FindAll("img"));
    }
}
