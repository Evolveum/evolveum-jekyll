require 'asciidoctor'
require 'asciidoctor/extensions'

module Evolveum

  class AsciidocTocTreeprocessor < Asciidoctor::Extensions::Treeprocessor
    def process(document)
      %w[toc toc-placement toc-position].each { |name| document.remove_attr(name) }
      nil
    end
  end

end
