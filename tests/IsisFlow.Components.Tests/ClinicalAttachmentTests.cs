using IsisFlow.Domain;
using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class ClinicalAttachmentTests
{
    [Fact]
    public void AttachmentRoundTripPreservesBinaryAndDetectsTampering()
    {
        var bytes = "%PDF-1.7\nFictitious fixture"u8.ToArray();
        var attachment = ClinicalAttachmentData.Create("../../fixture.exe", "application/pdf", bytes);
        Assert.Equal("fixture.pdf", attachment.Name);
        Assert.Equal(bytes, ClinicalAttachmentData.Verify(attachment));
        Assert.Throws<DomainException>(() => ClinicalAttachmentData.Verify(attachment with { Sha256 = "INVALID" }));
    }
    [Fact]
    public void AttachmentRejectsFalseMimeEmptyAndOversizedFiles()
    {
        Assert.Throws<DomainException>(() => ClinicalAttachmentData.Create("fixture.pdf", "application/pdf", "<script>"u8.ToArray()));
        Assert.Throws<DomainException>(() => ClinicalAttachmentData.Create("fixture.jpg", "image/jpeg", "%PDF-1.7"u8.ToArray()));
        Assert.Throws<DomainException>(() => ClinicalAttachmentData.Create("empty.pdf", "application/pdf", []));
        Assert.Throws<DomainException>(() => ClinicalAttachmentData.Create("large.pdf", "application/pdf", new byte[ClinicalAttachmentData.MaximumBytes + 1]));
    }
}
